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
import type { FindOptionsWhere, Repository } from 'typeorm';
import { In } from 'typeorm';
import { buildCertificateJwkFields } from '../../../../../core/index.ts';
import type { KeyEntity } from '../../../../database/domains/index.ts';
import { getRequestRealmId } from '../../../request/index.ts';

type PublishableKey = KeyEntity & { encryptionKey: string, signatureAlgorithm: `${JWTAlgorithm}` };

export type JwkControllerContext = {
    repository: Repository<KeyEntity>
};

@DController(['/jwks', '/realms/:realmId/jwks'])
export class JwkController {
    protected repository: Repository<KeyEntity>;

    constructor(ctx: JwkControllerContext) {
        this.repository = ctx.repository;
    }

    @DGet('', [])
    async getManyJwks(
        @DContext() event: IAppEvent,
    ): Promise<{ keys: OAuth2JsonWebKey[] }> {
        const entities = await this.repository.find({
            where: this.buildConditions(event),
            order: { priority: 'DESC' },
        });

        const keys = await Promise.all(
            entities
                .filter((entity) => this.isPublishable(entity))
                .map((entity) => this.toJsonWebKey(entity)),
        );

        return { keys };
    }

    @DGet('/:id', [])
    async getOneJwks(
        @DPath('id') id: string,
        @DContext() event: IAppEvent,
    ): Promise<OAuth2JsonWebKey> {
        if (!isUUID(id)) {
            throw JWKError.notFound(id);
        }

        const entity = await this.repository.findOne({ where: { ...this.buildConditions(event), id } });

        if (!entity) {
            throw JWKError.notFound(id);
        }

        if (!this.isPublishable(entity)) {
            throw JWKError.encryptionKeyMissing();
        }

        return this.toJsonWebKey(entity);
    }

    protected buildConditions(event: IAppEvent): FindOptionsWhere<KeyEntity> {
        const realmId = getRequestRealmId(event);

        return {
            type: In([JWKType.RSA, JWKType.EC]),
            use: JWKUse.SIGNATURE,
            // active + passive verify; disabled keys never publish.
            status: In([KeyStatus.ACTIVE, KeyStatus.PASSIVE]),
            ...(realmId ? { realmId } : {}),
        };
    }

    protected isPublishable(entity: KeyEntity): entity is PublishableKey {
        return !!entity.encryptionKey && !!entity.signatureAlgorithm;
    }

    protected async toJsonWebKey(entity: PublishableKey): Promise<OAuth2JsonWebKey> {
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
}
