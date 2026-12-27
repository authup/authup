/*
 * Copyright (c) 2024.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import type { LdapTlsOptions } from '@authup/core-kit';
import { parseLdapTlsOptions } from '@authup/core-kit';
import { ValidationError } from '@authup/errors';
import type { Change, Client, SearchOptions } from 'ldapjs';
import ldap from 'ldapjs';
import type { ILdapClient } from '../../../core/index.ts';
import type { LdapClientOptions } from './types.ts';

const LDAP_TIMEOUT_DEFAULT = 3_000;

export class LdapClient implements ILdapClient {
    protected options : LdapClientOptions;

    protected tls : LdapTlsOptions | undefined;

    protected driver : Client;

    protected timeout : number;

    /** Whether the open connection was upgraded by StartTLS. */
    protected secured : boolean;

    protected pending : Set<(error: Error) => void>;

    protected lastError : Error | undefined;

    constructor(options: LdapClientOptions) {
        // ldapjs reads both timeouts with parseInt, so a fraction below one
        // would read as 0 and disable them: whole milliseconds, rounded up.
        const timeout = options.timeout && options.timeout > 0 ?
            Math.ceil(options.timeout) :
            LDAP_TIMEOUT_DEFAULT;

        this.options = options;
        this.pending = new Set();
        this.lastError = undefined;
        this.timeout = timeout;
        this.secured = false;
        this.tls = this.parseTls(options.tls);
        this.driver = ldap.createClient({
            url: options.url,
            tlsOptions: this.tls,
            timeout,
            connectTimeout: timeout,
        });

        // ldapjs emits 'error' more than once per connection, and from socket
        // callbacks no caller can catch: the listener stays for the client's
        // lifetime and never throws.
        this.driver.on('error', (error: Error) => this.handleError(error));
    }

    protected handleError(error: Error) : void {
        this.lastError = error;

        const pending = [...this.pending];

        this.pending.clear();
        this.destroy();

        for (const reject of pending) {
            reject(error);
        }
    }

    async connect() : Promise<void> {
        return new Promise<void>((resolve, reject) => {
            if (this.lastError) {
                reject(this.lastError);

                return;
            }

            const fail = (error: Error) => {
                this.pending.delete(fail);
                reject(error);
            };
            const succeed = () => {
                this.pending.delete(fail);
                resolve();
            };

            this.pending.add(fail);

            const listener = () => {
                // a second bind reuses the connection, which takes one upgrade
                if (this.options.startTLS && !this.secured) {
                    // ldapjs bounds the reply to the request, not the handshake after it
                    const timer = setTimeout(
                        () => this.handleError(new Error('The ldap StartTLS handshake timed out.')),
                        this.timeout,
                    );

                    this.driver.starttls(
                        this.tls || {},
                        null,
                        (err) => {
                            clearTimeout(timer);

                            if (err) {
                                fail(err);

                                return;
                            }

                            this.secured = true;
                            succeed();
                        },
                    );
                } else {
                    succeed();
                }
            };

            if (this.driver.connected) {
                listener();

                return;
            }

            const errorListener = (error?: Error | null) => {
                if (error) {
                    fail(error);

                    return;
                }

                succeed();
            };

            this.secured = false;
            this.driver.connect();
            this.driver.once('connect', listener);
            this.driver.once('timeout', errorListener);
            this.driver.once('connectTimeout', errorListener);
            this.driver.once('connectError', errorListener);
        });
    }

    protected destroy() : void {
        try {
            this.driver.destroy();
        } catch {
            // the connection is given up either way
        }
    }

    /**
     * ldapjs hands the value to node's tls module inside a timer callback,
     * where a refusal is an uncaught exception: an invalid one must fail
     * here, before a driver exists.
     */
    protected parseTls(input: unknown) : LdapTlsOptions | undefined {
        try {
            return parseLdapTlsOptions(input);
        } catch {
            throw new ValidationError('The tls options of the ldap connection are invalid.');
        }
    }

    get connected() : boolean {
        return this.driver.connected;
    }

    public async bind(user?: string, password?: string) : Promise<void> {
        return new Promise<void>((resolve, reject) => {
            this.connect()
                .then(() => {
                    if (!user) {
                        user = this.options.user;
                        password = this.options.password;
                    }

                    if (!user) {
                        reject(new Error('User name not defined.'));

                        return;
                    }

                    if (!password) {
                        reject(new Error('User password not defined.'));

                        return;
                    }

                    this.driver.bind(user, password, (err) => {
                        if (err) {
                            reject(err);

                            return;
                        }

                        resolve();
                    });
                })
                .catch((e) => reject(e));
        });
    }

    async unbind() : Promise<void> {
        return new Promise<void>((resolve, reject) => {
            this.driver.unbind((err) => {
                if (err) {
                    // a peer that never closes would keep the socket open
                    this.destroy();
                    reject(err);

                    return;
                }

                resolve();
            });
        });
    }

    async add(name: string, data: Record<string, any>) {
        return new Promise<void>((resolve, reject) => {
            this.driver.add(name, data, (err) => {
                if (err) {
                    reject(err);

                    return;
                }

                resolve();
            });
        });
    }

    async del(name: string) : Promise<void> {
        return new Promise<void>((resolve, reject) => {
            this.driver.del(name, (err) => {
                if (err) {
                    reject(err);

                    return;
                }

                resolve();
            });
        });
    }

    async modify(name: string, change: Change | Change[]) : Promise<void> {
        return new Promise<void>((resolve, reject) => {
            this.driver.modify(name, change, (err) => {
                if (err) {
                    reject(err);

                    return;
                }

                resolve();
            });
        });
    }

    async search(options: SearchOptions, dn?: string) : Promise<Record<string, any>[]> {
        return new Promise((resolve, reject) => {
            this.driver.search(
                this.resolveDn(dn, this.options.baseDn),
                {
                    scope: 'sub',
                    ...options,
                },
                (err, res) => {
                    if (err) {
                        reject(err);

                        return;
                    }

                    const entries : Record<string, any>[] = [];

                    res.on('searchEntry', (searchEntry) => {
                        const entry : Record<string, any> = { dn: searchEntry.pojo.objectName };

                        for (let i = 0; i < searchEntry.attributes.length; i++) {
                            const attribute = searchEntry.attributes[i];

                            entry[attribute.type] = Array.isArray(attribute.values) ?
                                attribute.values.map((el: string) => el.trim()).filter(Boolean) :
                                attribute.values;
                        }

                        entries.push(entry);
                    });

                    res.on('error', (err) => {
                        reject(err);
                    });

                    res.on('end', (searchResult) => {
                        if (!searchResult || searchResult.status !== 0) {
                            reject(new Error('The ldap search was not successfully'));
                        } else {
                            resolve(entries);
                        }
                    });
                },
            );
        });
    }

    resolveDn(...input: unknown[]) : string {
        let output : string | undefined;

        for (let i = 0; i <= input.length; i++) {
            const el = input[i];

            if (typeof el !== 'string') {
                continue;
            }

            if (!output) {
                output = el;

                continue;
            }

            const dn = ldap.parseDN(output);

            if (dn.childOf(el) || dn.equals(el)) {
                continue;
            }

            output += `,${input[i]}`;
        }

        if (!output) {
            throw new SyntaxError('Dn could not be resolved.');
        }

        return output;
    }

    isDn(input: string | ldap.DN) : boolean {
        try {
            if (typeof input !== 'string') {
                return ldap.DN.isDN(input);
            }

            if (typeof (ldap.DN as Record<string, any>).fromString === 'function') {
                const dn = (ldap.DN as Record<string, any>).fromString(input);

                return typeof dn !== 'undefined';
            }

            return /^(?:(?:(?:[a-zA-Z0-9]+(?:[-._][a-zA-Z0-9]+)*)=(?:[\s]*[^,+\n=]+[\s]*)*)(?:[,][\s]*)?)+$/.test(input);
        } catch {
            return false;
        }
    }
}
