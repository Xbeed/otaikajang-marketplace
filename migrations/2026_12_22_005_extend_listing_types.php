<?php

use Illuminate\Database\Schema\Blueprint;

return [
    'up' => function ($builder) {
        if (! $builder->hasTable('marketplace_listings')) {
            return;
        }

        $builder->table('marketplace_listings', function (Blueprint $table) {
            $table->enum('type', ['physical', 'digital', 'service', 'subscription'])
                ->default('digital')
                ->change();
        });
    },
    'down' => function ($builder) {
        if (! $builder->hasTable('marketplace_listings')) {
            return;
        }

        $builder->table('marketplace_listings', function (Blueprint $table) {
            $table->enum('type', ['physical', 'digital'])
                ->default('digital')
                ->change();
        });
    },
];
