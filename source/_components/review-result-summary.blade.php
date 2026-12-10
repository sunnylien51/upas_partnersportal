@props([
    'title' => '審核結果',
    'titleBind' => null,
    'statusBind' => 'data-review-done-status',
    'salesBind' => 'data-review-done-sales',
    'entriesBind' => 'data-review-done-entries',
])

<p class="text-cb2 text-gray5" @if ($titleBind) {{ $titleBind }} @endif>{{ $title }}</p>
<div class="review-result-card">
    <div class="review-result-row">
        <span class="text-cb3 text-gray3 shrink-0">案件狀態</span>
        <span class="text-cb3 text-gray5 min-w-0 flex-1" {{ $statusBind }}>-</span>
    </div>
    <div class="review-result-row">
        <span class="text-cb3 text-gray3 shrink-0">承接業務</span>
        <span class="text-cb3 text-gray5 min-w-0 flex-1" {{ $salesBind }}>-</span>
    </div>
    {{-- 各人：身份 → 結果 → 備註（掃讀式；不顯示姓名） --}}
    <div class="review-result-entries-wrap">
        <p class="text-[12px] font-medium tracking-[0.04em] text-gray3">各人審核</p>
        <div class="review-result-entries" {{ $entriesBind }}></div>
    </div>
</div>
