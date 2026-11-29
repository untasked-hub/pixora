<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration {
    public function up(): void
    {
        Schema::create('brand_kits', function (Blueprint $table) {
            $table->uuid('id')->primary();
            $table->string('owner', 64)->nullable()->index();
            $table->foreignId('user_id')->nullable()->constrained()->nullOnDelete();
            $table->string('name', 120);
            $table->json('colors');
            $table->json('fonts');
            $table->json('logo_asset_ids');
            $table->boolean('is_default')->default(false);
            $table->timestamps();
        });
        DB::statement('CREATE UNIQUE INDEX brand_kits_user_default ON brand_kits (user_id) WHERE is_default AND user_id IS NOT NULL');
    }

    public function down(): void
    {
        Schema::dropIfExists('brand_kits');
    }
};
