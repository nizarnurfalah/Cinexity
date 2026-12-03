<?php

namespace App\Controllers;

class Home extends BaseController
{
    public function index(): string
    {
        $htmlPath = ROOTPATH . 'index.html';
        if (file_exists($htmlPath)) {
            return file_get_contents($htmlPath);
        }
        return view('welcome_message');
    }
}

