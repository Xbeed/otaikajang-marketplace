<?php

use Illuminate\Database\Schema\Blueprint;
use Flarum\Database\Migration;

return [
    'up' => function ($builder) {
        if (! $builder->hasTable('marketplace_discussions')) {
            $table = $builder->create('marketplace_discussions', function (Blueprint $table) {
                $table->uuid('id')->primary();
                $table->foreignId('listing_id')->constrained('marketplace_listings')->nullable()->cascade();
                $table->unsignedInteger('user_id')->nullable();
                $table->text('title');
                $table->text('description')->nullable();
                $table->decimal('price', 10, 2);
                $table->enum('status', ['draft', 'active', 'archived', 'sold'])->default('draft');
                $table->enum('type', ['physical', 'digital', 'service', 'subscription'])->default('digital');
                $table->integer('view_count')->default(0);
                $table->timestamp('created_at');
                $table->timestamp('updated_at');

                $table->index('listing_id');
                $table->index('user_id');
            });
        }
    },
    'down' => function ($builder) {
        if (! $builder->hasTable('marketplace_discussions')) {
            return;
        }

        $builder->table('marketplace_discussions', function (Blueprint $table) {
            $table->dropIndex('listing_id');
            $table->dropIndex('user_id');
        });
    },
];
