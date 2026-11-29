<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Builder;
use PDO;

trait StudioOwned
{
    public function scopeOwnedBy(Builder $query, ?User $user, ?string $guest): Builder
    {
        if ($user) {
            return $query->where($this->qualifyColumn('user_id'), $user->id);
        }

        return $query->whereNull($this->qualifyColumn('user_id'))
            ->whereNotNull($this->qualifyColumn('owner'))
            ->where($this->qualifyColumn('owner'), $guest);
    }

    public function scopeNameSearch(Builder $query, string $term, bool $includeId = false): Builder
    {
        if ($term === '') {
            return $query;
        }

        $pattern = '%'.strtr(mb_strtolower($term), ['!' => '!!', '%' => '!%', '_' => '!_']).'%';

        $connection = $query->getConnection();
        $lower = 'LOWER';
        if ($connection->getDriverName() === 'sqlite') {
            // SQLite's built-in LOWER folds ASCII only.
            $lower = 'pixora_lower';
            $connection->getReadPdo()->sqliteCreateFunction(
                $lower, fn (?string $value) => $value === null ? null : mb_strtolower($value), 1, PDO::SQLITE_DETERMINISTIC,
            );
        }

        return $query->where(function (Builder $query) use ($pattern, $includeId, $lower) {
            $query->whereRaw("$lower(name) LIKE ? ESCAPE '!'", [$pattern]);
            if ($includeId) {
                $query->orWhereRaw("LOWER(id) LIKE ? ESCAPE '!'", [$pattern]);
            }
        });
    }

    public function belongsToOwner(?User $user, ?string $guest): bool
    {
        return $user ? $this->user_id === $user->id
            : $guest !== null && $this->user_id === null && $this->owner !== null && hash_equals($this->owner, $guest);
    }
}
