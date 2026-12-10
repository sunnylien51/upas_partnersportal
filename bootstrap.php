<?php

use Illuminate\Container\Container;
use TightenCo\Jigsaw\Events\EventBus;
use TightenCo\Jigsaw\Jigsaw;

/** @var Container $container */
/** @var EventBus $events */

if (! function_exists('site_href')) {
    function site_href($page, string $path = '/'): string
    {
        $target = trim($path, '/');

        if ($target === '') {
            return './';
        }

        return $target . '/';
    }
}

if (! function_exists('site_asset')) {
    function site_asset($page, string $path): string
    {
        return ltrim($path, '/');
    }
}

if (! function_exists('site_vite')) {
    function site_vite(string $asset, $page): string
    {
        $url = (string) vite($asset, '/static');

        if (preg_match('#^https?://#i', $url) === 1) {
            return $url;
        }

        return ltrim($url, '/');
    }
}

if (! function_exists('oem_staff_options')) {
    /** 商機承接／審核起點選項：已核准原廠內部人員（業務／主管／高階） */
    function oem_staff_options($page): array
    {
        $options = [];
        foreach ($page->partners ?? [] as $partner) {
            $identity = $partner['identity'] ?? '';
            if (($partner['status'] ?? '') !== 'approved' || ! in_array($identity, ['oem_director', 'oem_manager', 'oem_sales'], true)) {
                continue;
            }
            $name = trim((string) ($partner['name'] ?? ''));
            $email = trim((string) ($partner['email'] ?? ''));
            $label = $email !== '' ? $email : ($name !== '' ? $name : (string) $partner['id']);
            $options[] = [
                'value' => $partner['id'],
                'label' => $label,
                'name' => $name !== '' ? $name : (string) $partner['id'],
                'email' => $email,
                'identity' => $identity,
                'manager_id' => trim((string) ($partner['manager_id'] ?? '')),
            ];
        }

        return $options;
    }
}

if (! function_exists('resolve_oem_review_chain')) {
    /**
     * 依所選原廠人員往上展開審核鏈（1～3 人）：本人 → 直屬主管 → 再上一層。
     * 可選業務／主管／高階；缺 manager_id 則鏈在該層結束。
     */
    function resolve_oem_review_chain($page, string $startId): array
    {
        $byId = [];
        foreach ($page->partners ?? [] as $partner) {
            $id = (string) ($partner['id'] ?? '');
            if ($id !== '') {
                $byId[$id] = $partner;
            }
        }

        $roleOrder = ['oem_sales' => 1, 'oem_manager' => 2, 'oem_director' => 3];
        $chain = [];
        $seen = [];
        $currentId = trim($startId);

        while ($currentId !== '' && ! isset($seen[$currentId])) {
            $seen[$currentId] = true;
            $partner = $byId[$currentId] ?? null;
            if (! $partner) {
                break;
            }

            $identity = (string) ($partner['identity'] ?? '');
            if (! isset($roleOrder[$identity])) {
                break;
            }

            $chain[] = [
                'partner_id' => $currentId,
                'role' => $identity,
                'name' => trim((string) ($partner['name'] ?? '')) ?: $currentId,
                'email' => trim((string) ($partner['email'] ?? '')),
            ];

            $currentId = trim((string) ($partner['manager_id'] ?? ''));
        }

        return $chain;
    }
}

$events->beforeBuild(function (Jigsaw $jigsaw) {
    if ($jigsaw->getEnvironment() !== 'production') {
        return;
    }

    $hotFile = $jigsaw->getSourcePath() . '/hot';
    if (is_file($hotFile)) {
        unlink($hotFile);
    }
});

$events->afterBuild(function (Jigsaw $jigsaw) {
    if ($jigsaw->getEnvironment() !== 'production') {
        return;
    }

    file_put_contents($jigsaw->getDestinationPath() . '/.nojekyll', '');
});
