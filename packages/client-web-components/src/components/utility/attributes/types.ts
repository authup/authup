/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import type { AttributeValue, AttributeValueType } from '@authup/core-kit';

/** The value types a row offers: every stored type but `legacy`. */
export type AttributeEditorType = Exclude<`${AttributeValueType}`, 'legacy'>;

export type AttributeEditorRow = {
    id: number,
    key: string,
    type: AttributeEditorType,
    /** The input of a string, number or json row. */
    text: string,
    /** The input of a boolean row. */
    flag: boolean,
};

export type AttributeEditorIssue = 'keyInvalid' |
'keyDuplicate' |
'numberInvalid' |
'jsonInvalid' |
'tooLong';

export type AttributeEditorRowIssues = {
    key?: AttributeEditorIssue,
    value?: AttributeEditorIssue,
};

export type AttributesEditorChange = {
    /**
     * What to send as `attributes`: a new or changed key with its value, a
     * removed stored key with `null`, an unchanged key not at all.
     */
    patch: Record<string, AttributeValue>,
    valid: boolean,
};

export type AttributesEditorState = AttributesEditorChange & {
    issues: Record<number, AttributeEditorRowIssues>,
    tooMany: boolean,
};

/** A record the editor reads its stored attributes from. */
export type AttributesRecord = {
    id?: string,
    attributes?: Record<string, AttributeValue>,
};
