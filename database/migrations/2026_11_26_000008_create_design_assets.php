<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration {
    public function up(): void
    {
        Schema::create('design_assets', function (Blueprint $table) {
            $table->string('id', 120)->primary();
            $table->string('owner', 64)->nullable()->index();
            $table->foreignId('user_id')->nullable()->constrained()->nullOnDelete();
            $table->timestamps();
        });

        Schema::create('design_asset_references', function (Blueprint $table) {
            $table->foreignUuid('design_id')->constrained()->cascadeOnDelete();
            $table->string('design_asset_id', 120)->index();
            $table->foreign('design_asset_id')->references('id')->on('design_assets')->cascadeOnDelete();
            $table->primary(['design_id', 'design_asset_id']);
        });

        $this->backfillReferences();
    }

    private function backfillReferences(): void
    {
        DB::table('designs')->select('id', 'document')->chunkById(50, function ($designs) {
            $assets = [];
            $references = [];
            $timestamp = now();

            foreach ($designs as $design) {
                $document = json_decode($design->document, true);
                $ids = [];

                foreach ($document['pages'] ?? [] as $page) {
                    foreach ($page['elements'] ?? [] as $element) {
                        $id = $element['fileId'] ?? null;
                        if (($element['type'] ?? null) === 'image' && is_string($id)
                            && preg_match('/^[a-zA-Z0-9_-]{1,120}$/D', $id)) {
                            $ids[$id] = $id;
                        }
                    }
                }

                foreach ($ids as $id) {
                    // Historic uploads did not record their uploader. Grant access through existing documents.
                    $assets[$id] = ['id' => $id, 'created_at' => $timestamp, 'updated_at' => $timestamp];
                    $references[] = ['design_id' => $design->id, 'design_asset_id' => $id];
                }
            }

            foreach (array_chunk($assets, 200) as $chunk) {
                DB::table('design_assets')->insertOrIgnore($chunk);
            }

            foreach (array_chunk($references, 200) as $chunk) {
                DB::table('design_asset_references')->insert($chunk);
            }
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('design_asset_references');
        Schema::dropIfExists('design_assets');
    }
};
