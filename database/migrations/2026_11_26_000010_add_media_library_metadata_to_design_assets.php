<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration {
    public function up(): void
    {
        Schema::table('design_assets', function (Blueprint $table) {
            $table->string('name', 160)->nullable();
            $table->string('mime_type', 100)->nullable();
            $table->unsignedBigInteger('byte_size')->nullable();
            $table->unsignedInteger('width')->nullable();
            $table->unsignedInteger('height')->nullable();
            $table->softDeletes();
        });
    }

    public function down(): void
    {
        Schema::table('design_assets', fn (Blueprint $table) =>
            $table->dropColumn(['name', 'mime_type', 'byte_size', 'width', 'height', 'deleted_at']));
    }
};
