<?php

namespace App\Http\Controllers;

use App\Http\Requests\CreateApiDesignRequest;
use App\Http\Requests\PatchApiDesignRequest;
use App\Http\Requests\SaveDesignRequest;
use App\Http\Responses\ApiError;
use App\Models\BrandKit;
use App\Models\Design;
use App\Policies\BrandKitPolicy;
use App\Policies\DesignPolicy;
use App\Services\ApiIdempotency;
use App\Services\BrandKitApplier;
use App\Services\DesignLibrary;
use App\Services\DesignWriter;
use App\Services\DocumentVersionService;
use App\Services\Lint\DesignLinter;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Validator;
use Illuminate\Support\Str;

class DesignApiController extends Controller
{
    public function __construct(
        private DesignPolicy $policy,
        private DesignWriter $writer,
        private ApiIdempotency $idempotency,
    ) {}

    public function templates(): JsonResponse
    {
        return response()->json(['data' => $this->readJson(public_path('templates-manifest.json'))]);
    }

    public function openapi(): JsonResponse
    {
        return JsonResponse::fromJsonString(file_get_contents(resource_path('openapi/v1.json')));
    }

    public function store(Request $request): JsonResponse
    {
        return $this->idempotency->run($request, 'designs.create', function () use ($request) {
            $data = app(CreateApiDesignRequest::class)->validated();
            $document = isset($data['template_id']) ? $this->fromTemplate($data['template_id']) : $data['document'];
            $document['name'] = $data['title'] ?? $document['name'];
            $document['width'] = (int) ($data['width'] ?? $document['width']);
            $document['height'] = (int) ($data['height'] ?? $document['height']);
            $design = $this->writer->create($request, $document, hash('sha256', 'api-user:'.$request->user()->id));

            return $this->respond($design, 201);
        });
    }

    public function show(Request $request, Design $design): JsonResponse
    {
        abort_unless($this->policy->view($request->user(), $design), 403);

        return $this->respond($design);
    }

    public function index(Request $request, DesignLibrary $library): JsonResponse
    {
        $rows = $library->filtered($request)->get()->map(fn (Design $design) => $this->designData($design));

        return response()->json(['data' => $rows]);
    }

    public function update(Request $request, Design $design, DesignLibrary $library): JsonResponse
    {
        abort_unless($this->policy->update($request->user(), $design), 403);
        $data = app(PatchApiDesignRequest::class)->validated();

        return DB::transaction(function () use ($request, $design, $library, $data) {
            $design = Design::query()->whereKey($design->id)->lockForUpdate()->firstOrFail();
            if (array_key_exists('folder_id', $data)) {
                $library->verifyFolder($request, $data['folder_id']);
                $design->update(['folder_id' => $data['folder_id']]);
            }
            if (isset($data['document']) || (isset($data['title']) && $data['title'] !== $design->name)) {
                $document = $data['document'] ?? $design->document;
                $document['name'] = $data['title'] ?? $document['name'];
                if (! $this->writer->replace($request, $design, $document, $design->revision)) {
                    $this->stale($design->refresh());
                }
            }

            return $this->respond($design);
        }, attempts: 3);
    }

    public function destroy(Request $request, Design $design): \Illuminate\Http\Response
    {
        abort_unless($this->policy->update($request->user(), $design), 403);
        $design->delete();

        return response()->noContent();
    }

    public function restore(Request $request, Design $design): JsonResponse
    {
        abort_unless($this->policy->update($request->user(), $design), 403);
        $restored = $this->policy->owned($request->user(), null)->onlyTrashed()->whereKey($design->id)->restore();
        abort_unless($restored, 404);

        return $this->respond($design->refresh());
    }

    public function lint(Request $request, Design $design, DesignLinter $linter): JsonResponse
    {
        abort_unless($this->policy->view($request->user(), $design), 403);
        $document = DocumentVersionService::normalize($design->document);
        $data = $request->validate(['page_index' => 'sometimes|integer|min:0|max:'.(count($document['pages']) - 1)]);
        $issues = $linter->lint($document, isset($data['page_index']) ? (int) $data['page_index'] : null);
        $errors = count(array_filter($issues, static fn ($issue) => $issue['severity'] === 'error'));

        return response()->json(['data' => [
            'design_id' => $design->id,
            'revision' => $design->revision,
            'summary' => ['total' => count($issues), 'errors' => $errors, 'warnings' => count($issues) - $errors],
            'issues' => $issues,
        ]]);
    }

    public function command(Request $request, Design $design): JsonResponse
    {
        abort_unless($this->policy->update($request->user(), $design), 403);

        return $this->idempotency->run($request, 'designs.commands:'.$design->id, function () use ($request, $design) {
            $design->refresh();
            abort_if($design->trashed(), 404);
            $match = $request->header('If-Match');
            if ($match === null) {
                ApiError::fail(428, 'precondition_required', 'Send the current ETag in the If-Match header.');
            }
            if (! in_array(trim($match), [$this->etag($design), 'rev-'.$design->revision, '"'.$design->revision.'"'], true)) {
                $this->stale($design);
            }

            $data = $request->validate([
                'op' => 'required|in:set_text,move_element,resize_element,set_text_color,apply_brand_kit',
                'brand_kit_id' => 'required_if:op,apply_brand_kit|uuid',
                'scope' => 'sometimes|in:page,all',
                'page_id' => 'required_if:op,set_text|uuid',
                'element_id' => 'required_unless:op,apply_brand_kit|uuid',
                'text' => 'present_if:op,set_text|string|max:10000',
                'x' => 'required_if:op,move_element|numeric:strict|between:-10000,10000',
                'y' => 'required_if:op,move_element|numeric:strict|between:-10000,10000',
                'width' => 'required_if:op,resize_element|numeric:strict|between:1,10000',
                'height' => 'required_if:op,resize_element|numeric:strict|between:1,10000',
                'color' => ['required_if:op,set_text_color', 'regex:/^#[a-fA-F0-9]{6}$/D'],
            ]);

            $document = $design->document;
            if ($data['op'] === 'apply_brand_kit') {
                $document = $this->applyBrandKit($request, $document, $data);
            } else {
                $this->applyCommand($document, $data);
            }
            $validation = SaveDesignRequest::create('/', 'POST', ['document' => $document, 'revision' => $design->revision]);
            Validator::make($validation->all(), $validation->rules())->after($validation->after())->validate();

            if (! $this->writer->replace($request, $design, $document, $design->revision)) {
                $this->stale($design->refresh());
            }

            unset($data['text']);

            return $this->respond($design, applied: $data);
        });
    }

    private function applyBrandKit(Request $request, array $document, array $data): array
    {
        $kit = BrandKit::findOrFail($data['brand_kit_id']);
        abort_unless(app(BrandKitPolicy::class)->view($request->user(), $kit), 403);
        $pageId = null;
        if (($data['scope'] ?? 'all') === 'page') {
            $pageId = $data['page_id'] ?? $document['pages'][0]['id'];
            if (! in_array($pageId, array_column($document['pages'], 'id'), true)) {
                ApiError::fail(404, 'page_not_found', 'The selected page does not exist.');
            }
        }

        return BrandKitApplier::apply($document, $kit->only('colors', 'fonts'), $pageId);
    }

    private function applyCommand(array &$document, array $data): void
    {
        $pageId = $data['page_id'] ?? null;
        $foundPage = false;
        $targets = [];
        foreach ($document['pages'] as $pageIndex => $page) {
            if ($pageId !== null && $page['id'] !== $pageId) {
                continue;
            }
            $foundPage = true;
            foreach ($page['elements'] as $elementIndex => $element) {
                if ($element['id'] === $data['element_id']) {
                    $targets[] = [$pageIndex, $elementIndex];
                }
            }
        }
        if (! $foundPage) {
            ApiError::fail(404, 'page_not_found', 'The selected page does not exist.');
        }
        if ($targets === []) {
            ApiError::fail(404, 'element_not_found', 'The element does not exist on the selected page.');
        }
        if (count($targets) > 1) {
            ApiError::fail(422, 'ambiguous_element', 'Send page_id to identify the selected element.');
        }
        [[$pageIndex, $elementIndex]] = $targets;
        $element = &$document['pages'][$pageIndex]['elements'][$elementIndex];
        if (in_array($data['op'], ['set_text', 'set_text_color'], true) && $element['type'] !== 'text') {
            ApiError::fail(422, 'invalid_element_type', 'The selected element must be a text layer.');
        }
        if ($element['locked'] ?? false) {
            ApiError::fail(409, 'element_locked', 'Unlock the selected layer before editing it.');
        }
        $changes = match ($data['op']) {
            'set_text' => ['text' => $data['text']],
            'set_text_color' => ['fill' => $data['color']],
            'move_element' => ['x' => $data['x'], 'y' => $data['y']],
            'resize_element' => ['w' => $data['width'], 'h' => $data['height']],
        };
        $element = array_replace($element, $changes);
    }

    private function fromTemplate(string $id): array
    {
        foreach ($this->readJson(resource_path('templates/documents.json')) as $template) {
            if ($template['id'] === $id) {
                $document = $template['document'];
                foreach ($document['pages'] as &$page) {
                    $page['id'] = (string) Str::uuid();
                    foreach ($page['elements'] as &$element) {
                        $element['id'] = (string) Str::uuid();
                    }
                    unset($element);
                }

                return $document;
            }
        }

        ApiError::fail(404, 'template_not_found', 'Choose a template ID from GET /api/v1/templates.');
    }

    private function readJson(string $path): array
    {
        return json_decode(file_get_contents($path), true, flags: JSON_THROW_ON_ERROR);
    }

    private function etag(Design $design): string
    {
        return '"rev-'.$design->revision.'"';
    }

    private function stale(Design $design): never
    {
        ApiError::fail(412, 'stale_revision', 'Fetch the current design and retry with its ETag.', [
            'current_revision' => $design->revision,
            'current_etag' => $this->etag($design),
        ]);
    }

    private function respond(Design $design, int $status = 200, ?array $applied = null): JsonResponse
    {
        $data = $this->designData($design);
        if ($applied !== null) {
            $data['applied'] = $applied;
        }

        return response()->json(['data' => $data], $status)->header('ETag', $this->etag($design));
    }

    private function designData(Design $design): array
    {
        return [
            'id' => $design->id,
            'title' => $design->name,
            'folder_id' => $design->folder_id,
            'deleted_at' => $design->deleted_at,
            'revision' => $design->revision,
            'studio_url' => rtrim(config('app.url') ?: url('/'), '/').'/?design='.$design->id,
            'updated_at' => $design->updated_at?->toISOString(),
            'document' => DocumentVersionService::normalize($design->document),
        ];
    }
}
