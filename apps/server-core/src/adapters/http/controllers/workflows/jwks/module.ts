/*
 * Copyright (c) 2024.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { KeyStatus } from '@authup/core-kit';
import { isUUID } from '@authup/kit';
import { AsymmetricKey } from '@authup/server-kit';
import type { JWTAlgorithm, OAuth2JsonWebKey } from '@authup/specs';
import { JWKError, JWKType, JWKUse } from '@authup/specs';
import {
    DContext,
    DController,
    DGet,
    DPath,
} from '@routup/decorators';
import type { IAppEvent } from 'routup';
import type { Repository } from 'typeorm';
import { In } from 'typeorm';
import { buildCertificateJwkFields } from '../../../../../core/index.ts';
import type { KeyEntity } from '../../../../database/domains/index.ts';
import { getRequestStringParam } from '../../../request/index.ts';

type PublishableKey = KeyEntity & { encryptionKey: string, signatureAlgorithm: `${JWTAlgorithm}` };

function isPublishable(entity: KeyEntity): entity is PublishableKey {
    return !!entity.encryptionKey && !!entity.signatureAlgorithm;
}

async function toJsonWebKey(entity: PublishableKey): Promise<OAuth2JsonWebKey> {
    const container = await AsymmetricKey.fromBase64({
        format: 'spki',
        key: entity.encryptionKey,
        options: AsymmetricKey.buildImportOptionsForJWTAlgorithm(entity.signatureAlgorithm),
    });

    const jsonWebKey = await container.toJWK();
    const certificateFields = await buildCertificateJwkFields(entity.certificate);

    return {
        ...jsonWebKey,
        kid: entity.id,
        alg: entity.signatureAlgorithm,
        ...certificateFields,
    };
}

export async function getJwksRouteHandler(
    repository: Repository<KeyEntity>,
    realmId?: string,
) : Promise<{ keys: OAuth2JsonWebKey[] }> {
    const entities = await repository.find({
        where: {
            type: In([JWKType.RSA, JWKType.EC]),
            use: JWKUse.SIGNATURE,
            // active + passive verify; disabled keys never publish.
            status: In([KeyStatus.ACTIVE, KeyStatus.PASSIVE]),
            ...(realmId ? { realmId } : {}),
        },
        order: { priority: 'DESC' },
    });

    const keys = await Promise.all(entities.filter(isPublishable).map(toJsonWebKey));

    return { keys };
}

export async function getJwkRouteHandler(
    repository: Repository<KeyEntity>,
    keyId: string,
    realmId?: string,
) : Promise<OAuth2JsonWebKey> {
    if (!isUUID(keyId)) {
        throw JWKError.notFound(keyId);
    }

    const entity = await repository.findOne({
        where: {
            type: In([JWKType.RSA, JWKType.EC]),
            use: JWKUse.SIGNATURE,
            status: In([KeyStatus.ACTIVE, KeyStatus.PASSIVE]),
            id: keyId,
            ...(realmId ? { realmId } : {}),
        },
    });

    if (!entity) {
        throw JWKError.notFound(keyId);
    }

    if (!isPublishable(entity)) {
        throw JWKError.encryptionKeyMissing();
    }

    return toJsonWebKey(entity);
}

export type JwkControllerContext = {
    repository: Repository<KeyEntity>
};

@DController('')
export class JwkController {
    protected repository: Repository<KeyEntity>;

    constructor(ctx: JwkControllerContext) {
        this.repository = ctx.repository;
    }

    @DGet('/jwks', [])
    async getManyJwks(
        @DContext() event: IAppEvent,
    ): Promise<{ keys: OAuth2JsonWebKey[] }> {
        return getJwksRouteHandler(this.repository, getRequestStringParam(event, 'realmId'));
    }

    @DGet('/jwks/:id', [])
    async getOneJwks(@DPath('id') id: string): Promise<OAuth2JsonWebKey> {
        return getJwkRouteHandler(this.repository, id);
    }
}
