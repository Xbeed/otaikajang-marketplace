<?php

use Flarum\Database\Migration;
use Flarum\Group\Group;
use Illuminate\Database\Schema\Blueprint;

return [
    'up' => function ($builder) {
        if (! $builder->hasTable('group_permission')) {
            return;
        }

        $defaults = [
            [Group::GUEST_ID, 'marketplace.viewMarketplace'],
            [Group::MEMBER_ID, 'marketplace.submitListing'],
            [Group::MODERATOR_ID, 'marketplace.editOthersListings'],
        ];

        foreach ($defaults as [$groupId, $permission]) {
            $exists = $builder->getConnection()
                ->table('group_permission')
                ->where('group_id', $groupId)
                ->where('permission', $permission)
                ->exists();

            if (! $exists) {
                $builder->getConnection()->table('group_permission')->insert([
                    'group_id' => $groupId,
                    'permission' => $permission,
                    'created_at' => date('Y-m-d H:i:s'),
                ]);
            }
        }
    },
    'down' => function ($builder) {
        if (! $builder->hasTable('group_permission')) {
            return;
        }

        $builder->getConnection()->table('group_permission')
            ->whereIn('permission', [
                'marketplace.viewMarketplace',
                'marketplace.submitListing',
                'marketplace.editOthersListings',
            ])
            ->delete();
    },
];
