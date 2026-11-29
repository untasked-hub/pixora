<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration {
    public function up(): void
    {
        Schema::create('design_folders', function (Blueprint $table) {
            $table->uuid('id')->primary();
            $table->string('owner', 64)->nullable()->index();
            $table->foreignId('user_id')->nullable()->constrained()->nullOnDelete();
            $table->string('name', 120);
            $table->string('color', 24)->nullable();
            $table->timestamps();
        });

        // SQLite supports adding an inline nullable reference without rebuilding designs
        // (which already has dependent asset and render rows).
        if (DB::getDriverName() === 'sqlite') {
            DB::statement('ALTER TABLE designs ADD COLUMN folder_id varchar REFERENCES design_folders(id) ON DELETE SET NULL');
        } else {
            Schema::table('designs', fn (Blueprint $table) =>
                $table->foreignUuid('folder_id')->nullable()->constrained('design_folders')->nullOnDelete());
        }

        Schema::table('designs', function (Blueprint $table) {
            $table->index('folder_id');
            $table->softDeletes();
        });
    }

    public function down(): void
    {
        Schema::table('designs', fn (Blueprint $table) => $table->dropIndex(['folder_id']));
        if (DB::getDriverName() !== 'sqlite') {
            Schema::table('designs', fn (Blueprint $table) => $table->dropForeign(['folder_id']));
        }
        Schema::table('designs', fn (Blueprint $table) => $table->dropColumn(['folder_id', 'deleted_at']));
        Schema::dropIfExists('design_folders');
    }
};
