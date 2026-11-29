<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('design_share_links', function (Blueprint $table) {
            $table->uuid('id')->primary();
            $table->foreignUuid('design_id')->index()->constrained()->cascadeOnDelete();
            $table->string('token', 64)->unique();
            $table->string('label', 120)->nullable();
            $table->string('role', 20)->default('view');
            $table->timestamp('expires_at')->nullable();
            $table->timestamp('revoked_at')->nullable();
            $table->unsignedBigInteger('created_by_user_id')->nullable()->index();
            $table->string('guest_key', 64)->nullable()->index();
            $table->unsignedInteger('access_count')->default(0);
            $table->timestamp('last_accessed_at')->nullable();
            $table->timestamps();
        });

        Schema::create('design_comments', function (Blueprint $table) {
            $table->uuid('id');
            // PostgreSQL needs the explicit primary command before the self-reference.
            $table->primary('id');
            $table->foreignUuid('design_id')->index()->constrained()->cascadeOnDelete();
            $table->foreignUuid('parent_id')->nullable()->index()->constrained('design_comments')->cascadeOnDelete();
            $table->unsignedInteger('page_index')->default(0);
            $table->string('layer_id', 120)->nullable();
            $table->float('anchor_x')->nullable();
            $table->float('anchor_y')->nullable();
            $table->string('author_name', 80);
            $table->unsignedBigInteger('author_user_id')->nullable()->index();
            $table->string('author_guest_key', 64)->nullable()->index();
            $table->foreignUuid('share_link_id')->nullable()->index()->constrained('design_share_links')->nullOnDelete();
            $table->text('body');
            $table->timestamp('resolved_at')->nullable();
            $table->string('resolved_by_name', 80)->nullable();
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('design_comments');
        Schema::dropIfExists('design_share_links');
    }
};
