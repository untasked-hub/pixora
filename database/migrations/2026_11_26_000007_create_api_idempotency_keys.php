<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration {
    public function up(): void
    {
        Schema::create('api_idempotency_keys', function (Blueprint $table) {
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            $table->string('endpoint', 100);
            $table->string('key', 255);
            $table->string('payload_hash', 64);
            $table->unsignedSmallInteger('status')->nullable();
            $table->text('body')->nullable();
            $table->string('etag')->nullable();
            $table->primary(['user_id', 'endpoint', 'key']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('api_idempotency_keys');
    }
};
