<?php

use Illuminate\Database\Schema\Blueprint;

return [
    'up' => function ($builder) {
        if ($builder->hasTable('marketplace_files') && ! $builder->hasColumn('marketplace_files', 'is_listing_image')) {
            $builder->table('marketplace_files', function (Blueprint $table) {
                $table->boolean('is_listing_image')->default(false)->after('is_primary');
            });
        }
    },
    'down' => function ($builder) {
        if ($builder->hasTable('marketplace_files') && $builder->hasColumn('marketplace_files', 'is_listing_image')) {
            $builder->table('marketplace_files', function (Blueprint $table) {
                $table->dropColumn('is_listing_image');
            });
        }
    },
];
