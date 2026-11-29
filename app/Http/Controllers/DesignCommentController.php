<?php

namespace App\Http\Controllers;

use App\Models\Design;
use App\Models\DesignShareLink;
use App\Policies\DesignPolicy;
use App\Services\SharedDesign;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;

class DesignCommentController extends Controller
{
    public function __construct(private DesignPolicy $policy, private SharedDesign $shares) {}

    private function owned(Request $request, string $id): Design
    {
        return $this->policy->owned($request->user(), $this->policy->guest($request))->findOrFail($id);
    }

    public function index(Request $request, string $id)
    {
        return $this->listing($request, $this->owned($request, $id));
    }

    public function sharedIndex(Request $request, string $token)
    {
        [$design] = $this->shares->find($token);

        return $this->listing($request, $design);
    }

    private function listing(Request $request, Design $design)
    {
        $data = $request->validate([
            'page_index' => 'integer|between:0,2147483647',
            'status' => 'in:all,open,resolved',
        ]);
        $query = $design->comments();
        if (isset($data['page_index'])) {
            $query->where('page_index', $data['page_index']);
        }
        if (in_array($data['status'] ?? 'all', ['open', 'resolved'], true)) {
            $resolved = $data['status'] === 'resolved';
            $match = fn (Builder $row) => $row->whereNull('resolved_at', 'and', $resolved);
            $query->where(fn (Builder $row) => $row
                ->where(fn (Builder $root) => $match($root->whereNull('parent_id')))
                ->orWhereHas('parent', $match));
        }

        return response()->json(['comments' => $query->oldest()->orderBy('id')->get()]);
    }

    public function store(Request $request, string $id)
    {
        return DB::transaction(fn () => $this->create($request, $this->owned($request, $id)));
    }

    public function sharedStore(Request $request, string $token)
    {
        return DB::transaction(function () use ($request, $token) {
            [$design, $link] = $this->shares->find($token, true);
            abort_unless($link->canComment(), 403, 'This link does not allow comments.');

            return $this->create($request, $design, $link);
        });
    }

    private function create(Request $request, Design $design, ?DesignShareLink $link = null)
    {
        $document = $design->document;
        $pageCount = max(1, count($document['pages'] ?? []));
        $data = $request->validate([
            'parent_id' => ['nullable', 'uuid', Rule::exists('design_comments', 'id')
                ->where('design_id', $design->id)->whereNull('parent_id')],
            'body' => 'required|string|max:10000',
            'page_index' => 'integer|min:0|max:'.($pageCount - 1),
            'layer_id' => 'nullable|string|max:120',
            'anchor_x' => 'nullable|required_with:anchor_y|numeric|min:0|max:'.($document['width'] ?? 4096),
            'anchor_y' => 'nullable|required_with:anchor_x|numeric|min:0|max:'.($document['height'] ?? 4096),
            'author_name' => 'nullable|string|max:80',
        ]);

        if (isset($data['parent_id'])) {
            $data['page_index'] = $design->comments()->sharedLock()->findOrFail($data['parent_id'])->page_index;
            unset($data['layer_id'], $data['anchor_x'], $data['anchor_y']);
        }

        $user = $request->user();
        $data['author_name'] = $this->authorName($request, $data);

        $comment = $design->comments()->create($data + [
            'author_user_id' => $user?->id,
            'author_guest_key' => $user ? null : $this->policy->guest($request, true),
            'share_link_id' => $link?->id,
        ]);

        return response()->json(['comment' => $comment->refresh()], 201);
    }

    public function update(Request $request, string $id, string $comment)
    {
        return DB::transaction(fn () => $this->change($request, $this->owned($request, $id), $comment));
    }

    public function sharedUpdate(Request $request, string $token, string $comment)
    {
        return DB::transaction(function () use ($request, $token, $comment) {
            [$design, $link] = $this->shares->find($token, true);
            abort_unless($link->canComment(), 403, 'This link does not allow comments.');

            return $this->change($request, $design, $comment, true);
        });
    }

    private function change(Request $request, Design $design, string $id, bool $shared = false)
    {
        $comment = $design->comments()->lockForUpdate()->findOrFail($id);
        $data = $request->validate([
            'body' => $shared ? 'prohibited' : 'sometimes|required|string|max:10000',
            'resolved' => $shared ? 'required|boolean' : 'sometimes|required|boolean',
            'author_name' => 'nullable|string|max:80',
        ]);
        if (array_key_exists('resolved', $data)) {
            abort_if($comment->parent_id !== null, 422, 'Resolve or reopen the thread at its first comment.');
            if ((bool) $data['resolved'] !== ($comment->resolved_at !== null)) {
                $comment->resolved_at = $data['resolved'] ? now() : null;
                $comment->resolved_by_name = $data['resolved'] ? $this->authorName($request, $data) : null;
            }
        }
        if (isset($data['body'])) {
            $comment->body = $data['body'];
        }
        $comment->save();

        return response()->json(['comment' => $comment]);
    }

    private function authorName(Request $request, array $data): string
    {
        return mb_substr($data['author_name'] ?? $request->user()?->name ?? 'Guest', 0, 80);
    }

    public function destroy(Request $request, string $id, string $comment)
    {
        $this->owned($request, $id)->comments()->findOrFail($comment)->delete();

        return response()->noContent();
    }
}
