<?php

test('home renders Welcome', function () {
    $this->get('/')
        ->assertOk()
        ->assertInertia(fn ($page) => $page->component('Welcome'));
});

test('guest on dashboard is redirected home', function () {
    $this->get('/dashboard')->assertRedirect('/');
});
