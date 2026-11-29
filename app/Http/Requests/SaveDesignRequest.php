<?php

namespace App\Http\Requests;

use App\Services\DocumentVersionService;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Validator;

class SaveDesignRequest extends FormRequest
{
    public const FONT_FAMILIES = ['Inter', 'DM Sans', 'Space Grotesk', 'Playfair Display', 'Lora', 'JetBrains Mono', 'Arial', 'Georgia', 'Verdana', 'monospace'];

    public function authorize(): bool { return true; }

    protected function prepareForValidation(): void
    {
        $document = $this->input('document');
        if (! is_array($document) || ! is_array($document['pages'] ?? null)) return;
        foreach ($document['pages'] as $pageIndex => $page) {
            if (! is_array($page) || ! is_array($page['elements'] ?? null)) continue;
            foreach ($page['elements'] as $elementIndex => $element) {
                if (is_string($element['name'] ?? null)) {
                    $document['pages'][$pageIndex]['elements'][$elementIndex]['name'] =
                        DocumentVersionService::trimLayerName($element['name']);
                }
            }
        }
        $this->merge(['document' => $document]);
    }

    public function after(): array
    {
        return [
            function (Validator $validator): void {
                $pages = $this->input('document.pages');
                if (! is_array($pages)) {
                    return;
                }

                foreach ($pages as $pageIndex => $page) {
                    $elements = $page['elements'] ?? null;
                    if (! is_array($elements)) {
                        continue;
                    }

                    $seen = [];
                    foreach ($elements as $elementIndex => $element) {
                        $id = $element['id'] ?? null;
                        if (! is_string($id)) {
                            continue;
                        }
                        if (isset($seen[$id])) {
                            $validator->errors()->add(
                                "document.pages.$pageIndex.elements.$elementIndex.id",
                                'Element IDs must be unique within a page.',
                            );
                        }
                        $seen[$id] = true;
                    }
                }
            },
        ];
    }

    public function rules(): array
    {
        return [
            'revision' => 'required|integer|min:0',
            'document' => 'required|array:version,name,width,height,pages',
            'document.version' => ['sometimes', 'required', 'numeric:strict', 'integer', 'in:1,2'],
            'document.name' => 'required|string|max:120',
            'document.width' => 'required|numeric:strict|integer|between:100,4096',
            'document.height' => 'required|numeric:strict|integer|between:100,4096',
            'document.pages' => 'required|array|list|min:1|max:30',
            'document.pages.*' => 'required|array:id,bg,bg2,gradient,pattern,patternColor,patternOpacity,patternScale,patternExport,elements',
            'document.pages.*.id' => 'required|uuid|distinct:strict',
            'document.pages.*.bg' => ['required', 'regex:/^#[a-fA-F0-9]{6}$/D'],
            'document.pages.*.bg2' => ['sometimes', 'regex:/^#[a-fA-F0-9]{6}$/D'],
            'document.pages.*.gradient' => 'sometimes|boolean:strict',
            'document.pages.*.pattern' => 'sometimes|in:none,dots,grid,blueprint,diagonal,crosshatch,waves',
            'document.pages.*.patternColor' => ['sometimes', 'regex:/^#[a-fA-F0-9]{6}$/D'],
            'document.pages.*.patternOpacity' => 'sometimes|numeric:strict|between:0.02,1',
            'document.pages.*.patternScale' => 'sometimes|numeric:strict|integer|between:12,160',
            'document.pages.*.patternExport' => 'sometimes|boolean:strict',
            'document.pages.*.elements' => 'present|array|list|max:200',
            'document.pages.*.elements.*' => 'array:id,name,visible,type,x,y,w,h,rotation,fill,opacity,text,size,font,weight,align,letterSpacing,lineHeight,textTransform,fitText,radius,fileId,cropX,cropY,cropW,cropH,iconId,locked,shadow,shadowBlur,shadowOffsetX,shadowOffsetY,shadowColor,strokeWidth,strokeColor,flipX,flipY',
            'document.pages.*.elements.*.id' => 'required|uuid',
            'document.pages.*.elements.*.name' => 'sometimes|string|max:120',
            'document.pages.*.elements.*.visible' => 'sometimes|boolean:strict',
            'document.pages.*.elements.*.locked' => 'sometimes|boolean:strict',
            'document.pages.*.elements.*.type' => 'required|in:text,rect,ellipse,image,sticker',
            'document.pages.*.elements.*.x' => 'required|numeric:strict|between:-10000,10000',
            'document.pages.*.elements.*.y' => 'required|numeric:strict|between:-10000,10000',
            'document.pages.*.elements.*.w' => 'required|numeric:strict|between:1,10000',
            'document.pages.*.elements.*.h' => 'required|numeric:strict|between:1,10000',
            'document.pages.*.elements.*.rotation' => 'required|numeric:strict|between:-360,360',
            'document.pages.*.elements.*.fill' => ['required', 'regex:/^#[a-fA-F0-9]{6}$/D'],
            'document.pages.*.elements.*.opacity' => 'required|numeric:strict|between:0,1',
            'document.pages.*.elements.*.text' => 'present_if:document.pages.*.elements.*.type,text|string|max:10000',
            'document.pages.*.elements.*.size' => 'required_if:document.pages.*.elements.*.type,text|numeric:strict|between:8,500',
            'document.pages.*.elements.*.font' => 'required_if:document.pages.*.elements.*.type,text|in:'.implode(',', self::FONT_FAMILIES),
            'document.pages.*.elements.*.weight' => 'required_if:document.pages.*.elements.*.type,text|numeric:strict|integer|in:400,700',
            'document.pages.*.elements.*.align' => 'required_if:document.pages.*.elements.*.type,text|in:left,center,right',
            'document.pages.*.elements.*.letterSpacing' => 'sometimes|numeric:strict|between:-20,100',
            'document.pages.*.elements.*.lineHeight' => 'sometimes|numeric:strict|between:0.6,4',
            'document.pages.*.elements.*.textTransform' => 'sometimes|in:none,uppercase,lowercase,capitalize',
            'document.pages.*.elements.*.fitText' => 'sometimes|boolean:strict',
            'document.pages.*.elements.*.radius' => 'sometimes|numeric:strict|between:0,5000',
            'document.pages.*.elements.*.shadow' => 'sometimes|boolean:strict',
            'document.pages.*.elements.*.shadowBlur' => 'sometimes|numeric:strict|between:0,100',
            'document.pages.*.elements.*.shadowOffsetX' => 'sometimes|numeric:strict|between:-100,100',
            'document.pages.*.elements.*.shadowOffsetY' => 'sometimes|numeric:strict|between:-100,100',
            'document.pages.*.elements.*.shadowColor' => ['sometimes', 'regex:/^#[a-fA-F0-9]{6}$/D'],
            'document.pages.*.elements.*.strokeWidth' => 'sometimes|numeric:strict|between:0,40',
            'document.pages.*.elements.*.strokeColor' => ['sometimes', 'regex:/^#[a-fA-F0-9]{6}$/D'],
            'document.pages.*.elements.*.flipX' => 'sometimes|boolean:strict',
            'document.pages.*.elements.*.flipY' => 'sometimes|boolean:strict',
            'document.pages.*.elements.*.iconId' => ['required_if:document.pages.*.elements.*.type,sticker', 'string', \Illuminate\Validation\Rule::in(config('stickers'))],
            'document.pages.*.elements.*.fileId' => 'required_if:document.pages.*.elements.*.type,image|string|max:120|regex:/^[a-zA-Z0-9_-]+$/D',
            'document.pages.*.elements.*.cropX' => 'sometimes|numeric:strict|between:0,0.95',
            'document.pages.*.elements.*.cropY' => 'sometimes|numeric:strict|between:0,0.95',
            'document.pages.*.elements.*.cropW' => 'sometimes|numeric:strict|between:0.05,1',
            'document.pages.*.elements.*.cropH' => 'sometimes|numeric:strict|between:0.05,1',
        ];
    }
}
