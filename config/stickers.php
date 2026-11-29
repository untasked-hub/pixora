<?php

return array_column(json_decode(file_get_contents(resource_path('stickers.json')), true, flags: JSON_THROW_ON_ERROR), 'id');
