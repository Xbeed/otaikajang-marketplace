<?php

use Flarum\Database\Migration;
use Illuminate\Database\Schema\Blueprint;

return [
    'up' => function ($builder) {
        if (! $builder->hasColumn('marketplace_listings', 'discussion_id')) {
            $builder->table('marketplace_listings', function (Blueprint $table) {
                $table->unsignedBigInteger('discussion_id')->nullable();
                $table->index('discussion_id');
            });
        }
    },
    'down' => function ($builder) {
        if ($builder->hasColumn('marketplace_listings', 'discussion_id')) {
            $builder->table('marketplace_listings', function (Blueprint $table) {
                $table->dropIndex(['discussion_id']);
                $table->dropColumn('discussion_id');
            });
        }
    },
];
