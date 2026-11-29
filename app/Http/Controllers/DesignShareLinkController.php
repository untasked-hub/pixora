<?php

namespace App\Http\Controllers;

use App\Models\DesignShareLink;
use App\Policies\DesignPolicy;
use Illuminate\Http\Request;
use Illuminate\Support\Str;
use Illuminate\Support\Carbon;
use Illuminate\Validation\Rule;

class DesignShareLinkController extends Controller
{
    public function __construct(private DesignPolicy $policy) {}

    private function links(Request $request, string $id)
    {
        return $this->policy->owned($request->user(), $this->policy->guest($request))
            ->findOrFail($id)->shareLinks();
    }

    public function index(Request $request, string $id)
    {
        return response()->json(['share_links' => $this->links($request, $id)->latest()->orderBy('id')->get()]);
    }

    public function store(Request $request, string $id)
    {
        $links = $this->links($request, $id);
        $data = $request->validate([
            'role' => ['required', Rule::in(DesignShareLink::ROLES)],
            'label' => 'nullable|string|max:120',
            'expires_at' => 'nullable|date|after:now',
            'expires_in_hours' => 'integer|between:1,8760|prohibits:expires_at',
        ]);

        if (isset($data['expires_in_hours'])) {
            $data['expires_at'] = now()->addHours((int) $data['expires_in_hours']);
        }
        unset($data['expires_in_hours']);
        $data = $this->normalizeExpiry($data);

        $link = $links->create($data + [
            'token' => Str::random(64),
            'created_by_user_id' => $request->user()?->id,
            'guest_key' => $request->user() ? null : $this->policy->guest($request),
        ]);

        return response()->json([
            'share_link' => $link->refresh(),
            'url' => route('design.share-page', ['token' => $link->token]),
        ], 201);
    }

    public function update(Request $request, string $id, string $link)
    {
        $row = $this->links($request, $id)->findOrFail($link);
        $row->update($this->normalizeExpiry($request->validate([
            'role' => ['sometimes', 'required', Rule::in(DesignShareLink::ROLES)],
            'label' => 'sometimes|nullable|string|max:120',
            'expires_at' => 'sometimes|nullable|date|after:now',
        ])));

        return response()->json(['share_link' => $row]);
    }

    private function normalizeExpiry(array $data): array
    {
        if (isset($data['expires_at'])) {
            $data['expires_at'] = Carbon::parse($data['expires_at'])->setTimezone(config('app.timezone'));
        }

        return $data;
    }

    public function destroy(Request $request, string $id, string $link)
    {
        $links = $this->links($request, $id);
        $links->findOrFail($link);
        $links->whereKey($link)->whereNull('revoked_at')->update(['revoked_at' => now()]);

        return response()->noContent();
    }
}
