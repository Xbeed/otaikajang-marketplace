<?php

use Illuminate\Database\Schema\Blueprint;

return [
    'up' => function ($builder) {
        if (! $builder->hasTable('marketplace_listings')) {
            return;
        }

        // The listings migration was recorded before these indexes existed,
        // so add any that are still missing.
        foreach (['user_id', 'status', 'type'] as $column) {
            if (! $builder->hasIndex('marketplace_listings', [$column])) {
                $builder->table('marketplace_listings', function (Blueprint $table) use ($column) {
                    $table->index($column);
                });
            }
        }
    },
    'down' => function ($builder) {
        foreach (['user_id', 'status', 'type'] as $column) {
            if ($builder->hasIndex('marketplace_listings', [$column])) {
                $builder->table('marketplace_listings', function (Blueprint $table) use ($column) {
                    $table->dropIndex([$column]);
                });
            }
        }
    },
];
