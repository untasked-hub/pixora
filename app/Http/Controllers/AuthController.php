<?php

namespace App\Http\Controllers;

use App\Models\User;
use App\Services\ClaimStudioLibrary;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;

class AuthController extends Controller
{
    public function me(Request $request)
    {
        return response()->json([
            'user' => $this->serializeUser($request->user()),
            'csrfToken' => csrf_token(),
        ]);
    }

    public function register(Request $request)
    {
        $request->merge([
            'name' => trim((string) $request->input('name', '')),
            'email' => strtolower(trim((string) $request->input('email', ''))),
        ]);

        $data = $request->validate([
            'name' => ['required', 'string', 'min:1', 'max:80'],
            'email' => ['required', 'string', 'email', 'max:255', 'unique:users,email'],
            'password' => ['required', 'string', 'min:8', 'max:128', 'confirmed'],
        ]);

        $guestOwner = $this->guestOwnerHash($request);

        $user = User::create([
            'name' => $data['name'],
            'email' => $data['email'],
            'password' => $data['password'],
        ]);

        Auth::login($user, true);
        $request->session()->regenerate();

        $claimed = $this->claimGuestDesigns($guestOwner, $user->id);

        return response()->json([
            'user' => $this->serializeUser($user),
            'claimed' => $claimed,
            'csrfToken' => csrf_token(),
        ], 201);
    }

    public function login(Request $request)
    {
        $request->merge([
            'email' => strtolower(trim((string) $request->input('email', ''))),
        ]);

        $data = $request->validate([
            'email' => ['required', 'string', 'email'],
            'password' => ['required', 'string'],
            'remember' => ['sometimes', 'boolean'],
        ]);

        $guestOwner = $this->guestOwnerHash($request);

        if (! Auth::attempt(
            ['email' => $data['email'], 'password' => $data['password']],
            (bool) ($data['remember'] ?? true)
        )) {
            return response()->json([
                'message' => 'These credentials do not match our records.',
                'errors' => [
                    'email' => ['These credentials do not match our records.'],
                ],
            ], 422);
        }

        $request->session()->regenerate();
        $user = $request->user();
        $claimed = $this->claimGuestDesigns($guestOwner, $user->id);

        return response()->json([
            'user' => $this->serializeUser($user),
            'claimed' => $claimed,
            'csrfToken' => csrf_token(),
        ]);
    }

    public function logout(Request $request)
    {
        Auth::guard('web')->logout();
        $request->session()->invalidate();
        $request->session()->regenerateToken();

        return response()->json([
            'user' => null,
            'csrfToken' => csrf_token(),
        ]);
    }

    private function guestOwnerHash(Request $request): ?string
    {
        if (! $request->session()->has('studio_owner')) {
            return null;
        }

        return hash('sha256', (string) $request->session()->get('studio_owner'));
    }

    private function claimGuestDesigns(?string $guestOwner, int $userId): int
    {
        if (! $guestOwner) {
            return 0;
        }

        return app(ClaimStudioLibrary::class)->claim($guestOwner, $userId);
    }

    private function serializeUser(?User $user): ?array
    {
        if (! $user) {
            return null;
        }

        return [
            'id' => $user->id,
            'name' => $user->name,
            'email' => $user->email,
        ];
    }
}
