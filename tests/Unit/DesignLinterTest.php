<?php

use App\Services\Lint\DesignLinter;

test('the PHP linter conforms to the full design and single-page fixture', function () {
    $fixture = json_decode(file_get_contents(__DIR__.'/../Fixtures/design-lint.json'), true, flags: JSON_THROW_ON_ERROR);
    $linter = new DesignLinter;
    // JSON numbers have the same representation across PHP and TypeScript.
    $normalize = static fn ($value) => json_decode(json_encode($value, JSON_THROW_ON_ERROR), true, flags: JSON_THROW_ON_ERROR);
    expect($normalize($linter->lint($fixture['document'])))->toBe($fixture['expected'])
        ->and($normalize($linter->lint($fixture['document'], 1)))->toBe(array_values(array_filter(
            $fixture['expected'], static fn ($issue) => $issue['page_index'] === 1
        )));
});
