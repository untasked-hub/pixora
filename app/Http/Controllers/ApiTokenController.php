<?php

namespace App\Http\Controllers;

use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response;
use Illuminate\Validation\Rule;

class ApiTokenController extends Controller
{
    private const ABILITIES = ['designs:read', 'designs:write', 'templates:read'];

    private const FIELDS = ['id', 'name', 'abilities', 'last_used_at', 'expires_at', 'created_at'];

    public function index(Request $request): JsonResponse
    {
        return response()->json(['data' => $request->user()->tokens()->latest()->orderByDesc('id')->get(self::FIELDS)])
            ->header('Cache-Control', 'no-store');
    }

    public function store(Request $request): JsonResponse
    {
        $data = $request->validate([
            'name' => 'required|string|max:80',
            'abilities' => 'sometimes|array|list',
            'abilities.*' => ['required', 'string', 'distinct', Rule::in(self::ABILITIES)],
            'expires_in_days' => 'nullable|integer|between:1,365',
        ]);

        $token = $request->user()->createToken(
            $data['name'],
            $data['abilities'] ?? self::ABILITIES,
            isset($data['expires_in_days']) ? now()->addDays((int) $data['expires_in_days']) : null,
        );

        return response()->json([
            'token' => $token->plainTextToken,
            'access_token' => $token->accessToken->fresh()->only(self::FIELDS),
        ], 201)->header('Cache-Control', 'no-store');
    }

    public function destroy(Request $request, string $tokenId): Response
    {
        $id = filter_var($tokenId, FILTER_VALIDATE_INT, ['options' => ['min_range' => 1]]);
        abort_if($id === false, 404);
        abort_unless($request->user()->tokens()->whereKey($id)->delete(), 404);

        return response()->noContent();
    }
}
