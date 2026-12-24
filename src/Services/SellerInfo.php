<?php

namespace Otaikajang\Marketplace\Services;

use Flarum\Group\Group;
use Flarum\User\User;
use Otaikajang\Marketplace\Models\Listing;

/**
 * Formats seller rank, group and trust badge information for listings,
 * seller profile pages and the admin badge manager.
 */
class SellerInfo
{
    /**
     * @return string[]
     */
    public function groupNames(?User $user): array
    {
        if (! $user || ! $user->exists) {
            return [];
        }

        $names = [];

        foreach ($user->groups as $group) {
            if ($group->is_hidden) {
                continue;
            }

            $name = trim((string) ($group->name_singular ?: $group->name_plural));

            if ($name !== '') {
                $names[] = $name;
            }
        }

        if ($names === []) {
            $member = Group::find(Group::MEMBER_ID);
            $names[] = $member?->name_singular ?: 'Member';
        }

        return array_values(array_unique($names));
    }

    /**
     * @return array<string, mixed>
     */
    public function forUser(User $user): array
    {
        return [
            'id' => (string) $user->id,
            'username' => $user->username,
            'displayName' => $user->display_name,
            'avatarUrl' => $user->avatar_url,
            'groups' => $this->groupNames($user),
            'verified' => (bool) $user->marketplace_verified,
            'trusted' => (bool) $user->marketplace_trusted,
            'listingCount' => Listing::where('user_id', $user->id)->count(),
        ];
    }
}
