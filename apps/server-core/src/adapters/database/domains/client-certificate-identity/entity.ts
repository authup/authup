/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import {
    Column,
    CreateDateColumn,
    Entity,
    Index,
    JoinColumn,
    ManyToOne,
    PrimaryGeneratedColumn,
    Unique,
    UpdateDateColumn,
} from 'typeorm';
import { CLIENT_CERTIFICATE_IDENTITY_VALUE_MAX_LENGTH } from '@authup/core-kit';
import type {
    Client,
    ClientCertificateIdentity,
    ClientCertificateIdentityType,
    Realm,
    TrustAnchor,
} from '@authup/core-kit';
import { dateToISOStringTransformer } from '../../helpers/index.ts';
import { ClientEntity } from '../client/index.ts';
import { RealmEntity } from '../realm/index.ts';
import { TrustAnchorEntity } from '../trust-anchor/index.ts';

@Entity({ name: 'auth_client_certificate_identities' })
@Unique(['value', 'type', 'trustAnchorId'])
export class ClientCertificateIdentityEntity implements ClientCertificateIdentity {
    @PrimaryGeneratedColumn('uuid')
    id: string;

    @Column({ type: 'varchar', length: 16 })
    type: `${ClientCertificateIdentityType}`;

    @Column({ type: 'varchar', length: CLIENT_CERTIFICATE_IDENTITY_VALUE_MAX_LENGTH })
    value: string;

    // ------------------------------------------------------------------

    @Index()
    @CreateDateColumn({ name: 'created_at', transformer: dateToISOStringTransformer })
    createdAt: string;

    @Index()
    @UpdateDateColumn({ name: 'updated_at', transformer: dateToISOStringTransformer })
    updatedAt: string;

    // ------------------------------------------------------------------

    @Index()
    @Column({ name: 'trust_anchor_id' })
    trustAnchorId: TrustAnchor['id'];

    @ManyToOne(() => TrustAnchorEntity, { onDelete: 'CASCADE' })
    @JoinColumn({ name: 'trust_anchor_id' })
    trustAnchor: TrustAnchor;

    @Index()
    @Column({ name: 'client_id' })
    clientId: Client['id'];

    @ManyToOne(() => ClientEntity, { onDelete: 'CASCADE' })
    @JoinColumn({ name: 'client_id' })
    client: Client;

    @Index()
    @Column({ name: 'realm_id' })
    realmId: Realm['id'];

    @ManyToOne(() => RealmEntity, { onDelete: 'CASCADE' })
    @JoinColumn({ name: 'realm_id' })
    realm: RealmEntity;
}
