/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import type { RealmMinimal } from '@authup/client-web-kit';
import type { Realm } from '@authup/core-kit';

export type RealmPickerLayout = 'grid' | 'list';

export type RealmPickerItemSlotProps = {
    realm: Realm,
    select: () => void,
};

export type RealmPickerSlots = {
    item: RealmPickerItemSlotProps,
};

/** `popover` floats the list under the toggle, `inline` expands it below. */
export type RealmSwitcherMode = 'popover' | 'inline';

/** A url or a route location, as `<VCLink :to>` takes it. */
export type RealmSwitcherManageTarget = string | Record<string, any>;

export type RealmSwitcherLabelSlotProps = {
    realm: RealmMinimal,
    caption: string,
    label: string,
};

export type RealmSwitcherManageSlotProps = {
    label: string,
};

export type RealmSwitcherSlots = {
    label?: RealmSwitcherLabelSlotProps,
    manage?: RealmSwitcherManageSlotProps,
};
