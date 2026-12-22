<?php

use Illuminate\Database\Schema\Blueprint;

return [
    'up' => function ($builder) {
        if (! $builder->hasTable('marketplace_files')) {
            $builder->create('marketplace_files', function (Blueprint $table) {
                $table->uuid('id')->primary();
                $table->uuid('listing_id');
                $table->unsignedInteger('uploader_id');
                $table->string('name');
                $table->string('path');
                $table->string('mime_type')->nullable();
                $table->integer('size')->default(0);
                $table->boolean('is_primary')->default(false);
                $table->timestamps();

                $table->index('listing_id');
                $table->index('uploader_id');
            });
        }
    },
    'down' => function ($builder) {
        $builder->dropIfExists('marketplace_files');
    },
];
