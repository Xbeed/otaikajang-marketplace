<?php

use Flarum\Database\Migration;
use Flarum\Database\Table;
use Illuminate\Database\Schema\Blueprint;

return [
    'up' => function ($builder) {
        if (! $builder->hasTable('marketplace_listings')) {
            $table = $builder->create('marketplace_listings', function (Blueprint $table) {
                $table->uuid('id')->primary();
                $table->foreignId('user_id')->constrained('users');
                $table->string('title');
                $table->text('description')->nullable();
                $table->decimal('price', 10, 2)->default(0.00);
                $table->enum('status', ['draft', 'active', 'archived', 'sold'])->default('draft');
                $table->enum('type', ['physical', 'digital'])->default('digital');
                $table->boolean('is_featured')->default(false);
                $table->integer('view_count')->default(0);
                $table->integer('download_count')->default(0);
                $table->timestamps();

                $table->index('user_id');
                $table->index('status');
                $table->index('type');
            });
        }
    },
    'down' => function ($builder) {
        $builder->dropIfExists('marketplace_listings');
    }
];