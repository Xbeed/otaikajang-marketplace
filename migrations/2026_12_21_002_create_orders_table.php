<?php

use Illuminate\Database\Schema\Blueprint;

return [
    'up' => function ($builder) {
        if ($builder->hasTable('marketplace_orders')) {
            // An earlier migration run created this table but failed before
            // being recorded (foreign key type mismatch). The table is empty,
            // so repair the column types in place.
            $builder->table('marketplace_orders', function (Blueprint $table) {
                // listings.id is a uuid column; listing_id must match it.
                $table->uuid('listing_id')->change();
                // users.id is an unsigned int; user_id must match it.
                $table->unsignedInteger('user_id')->change();
            });

            foreach (['user_id', 'listing_id', 'status'] as $column) {
                if (! $builder->hasIndex('marketplace_orders', [$column])) {
                    $builder->table('marketplace_orders', function (Blueprint $table) use ($column) {
                        $table->index($column);
                    });
                }
            }

            return;
        }

        $builder->create('marketplace_orders', function (Blueprint $table) {
            $table->uuid('id')->primary();
            $table->unsignedInteger('user_id');
            $table->uuid('listing_id');
            $table->decimal('amount', 10, 2);
            $table->enum('status', ['pending', 'processing', 'completed', 'cancelled', 'refunded'])->default('pending');
            $table->string('payment_method')->nullable();
            $table->string('transaction_id')->nullable();
            $table->text('payment_details')->nullable();
            $table->timestamps();

            $table->index('user_id');
            $table->index('listing_id');
            $table->index('status');
        });
    },
    'down' => function ($builder) {
        $builder->dropIfExists('marketplace_orders');
    },
];
