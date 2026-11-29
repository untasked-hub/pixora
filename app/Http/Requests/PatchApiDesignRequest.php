<?php

namespace App\Http\Requests;

class PatchApiDesignRequest extends SaveDesignRequest
{
    public function rules(): array
    {
        $rules = $this->missing('document') ? [] : parent::rules();
        unset($rules['revision']);

        return $rules + [
            'title' => 'sometimes|required|string|max:120',
            'folder_id' => 'sometimes|nullable|uuid',
        ];
    }
}
