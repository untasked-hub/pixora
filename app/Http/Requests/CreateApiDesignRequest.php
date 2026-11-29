<?php

namespace App\Http\Requests;

class CreateApiDesignRequest extends SaveDesignRequest
{
    protected function prepareForValidation(): void
    {
        $document = $this->input('document');
        if (is_array($document) && ! array_key_exists('name', $document)) {
            $document['name'] = $this->input('title');
            $this->merge(['document' => $document]);
        }

        parent::prepareForValidation();
    }

    public function rules(): array
    {
        $rules = $this->filled('template_id') && $this->missing('document') ? [] : parent::rules();
        unset($rules['revision']);
        $rules['document'] = ['required_without:template_id', 'prohibits:template_id', 'array:version,name,width,height,pages'];

        return $rules + [
            'width' => 'sometimes|required|integer|between:100,4096',
            'height' => 'sometimes|required|integer|between:100,4096',
            'title' => 'required_without:template_id|string|max:120',
            'template_id' => 'required_without:document|prohibits:document|string|max:120',
        ];
    }
}
