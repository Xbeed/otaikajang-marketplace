<?php

use Illuminate\Database\Schema\Blueprint;

return [
    'up' => function ($builder) {
        if ($builder->hasTable('users')) {
            $missing = [];

            if (! $builder->hasColumn('users', 'marketplace_verified')) {
                $missing[] = 'marketplace_verified';
            }

            if (! $builder->hasColumn('users', 'marketplace_trusted')) {
                $missing[] = 'marketplace_trusted';
            }

            if ($missing !== []) {
                $builder->table('users', function (Blueprint $table) use ($missing) {
                    foreach ($missing as $column) {
                        $table->boolean($column)->default(false);
                    }
                });
            }
        }
    },
    'down' => function ($builder) {
        if ($builder->hasTable('users')) {
            $columns = array_values(array_filter(
                ['marketplace_verified', 'marketplace_trusted'],
                fn (string $column) => $builder->hasColumn('users', $column)
            ));

            if ($columns !== []) {
                $builder->table('users', function (Blueprint $table) use ($columns) {
                    $table->dropColumn($columns);
                });
            }
        }
    },
];
