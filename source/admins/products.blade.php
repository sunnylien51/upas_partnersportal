---
title: 專案產品
---
@extends('_layouts.app')

@section('body')
    <div class="page-body">
        <div
            class="content-wrapper"
            data-opportunity-products-admin
        >
            <div class="list-empty" data-opp-products-forbidden hidden>
                僅總管理者與系統管理員可維護商機專案產品與 U 數級距。
            </div>

            <div class="self-stretch flex flex-col gap-5" data-opp-products-allowed>
                <div class="self-stretch grid grid-cols-1 lg:grid-cols-2 items-start gap-5">
                    {{-- ========== 區塊 1：專案產品（中／英／日） ========== --}}
                    <section class="list-card p-6 gap-4 min-w-0">
                    <div class="self-stretch flex items-center justify-between gap-3">
                        <div class="inline-flex items-center gap-3">
                            <span class="section-accent" aria-hidden="true"></span>
                            <h2 class="text-ch5 text-gray5">專案產品</h2>
                        </div>
                        <span class="text-cb3 text-gray4 shrink-0">共 <span class="text-gray5 font-medium" data-opp-products-count>0</span> 項</span>
                    </div>

                    <div class="self-stretch flex items-center">
                        <div class="locale-tabs shrink-0" role="tablist" aria-label="編輯語系" data-opp-products-locale-tabs>
                            @foreach ($page->locales as $index => $locale)
                                <button
                                    type="button"
                                    class="locale-tab {{ $index === 0 ? 'is-active' : '' }}"
                                    role="tab"
                                    aria-selected="{{ $index === 0 ? 'true' : 'false' }}"
                                    data-opp-products-locale="{{ $locale }}"
                                >
                                    <span>{{ $locale }}</span>
                                    <span class="locale-tab-dot" data-locale-incomplete hidden aria-hidden="true"></span>
                                </button>
                            @endforeach
                        </div>
                    </div>

                    <div class="self-stretch flex flex-row items-center gap-2">
                        <label class="min-w-0 flex-1">
                            <span class="sr-only">新增產品名稱</span>
                            <input
                                type="text"
                                class="form-input"
                                placeholder="輸入中文產品名稱後新增"
                                maxlength="120"
                                data-opp-products-add-input
                            >
                        </label>
                        <button type="button" class="btn-primary shrink-0 whitespace-nowrap" data-opp-products-add>
                            <i data-lucide="plus" class="w-4 h-4"></i>
                            <span>新增產品</span>
                        </button>
                    </div>

                    <div class="list-empty" data-opp-products-empty hidden>尚無產品，請先新增。</div>
                    <div class="category-manager-list max-h-none" data-opp-products-list></div>
                    <p class="text-cb3 text-gray3">切換上方語系可分別編輯各語言顯示名稱（未填寫時商機表單自動回落中文）；可拖曳把手或用上下鍵調整順序。</p>
                </section>

                    {{-- ========== 區塊 2：U 數級距 ========== --}}
                    <section class="list-card p-6 gap-4 min-w-0">
                    <div class="self-stretch flex items-center justify-between gap-3">
                        <div class="inline-flex items-center gap-3">
                            <span class="section-accent" aria-hidden="true"></span>
                            <h2 class="text-ch5 text-gray5">U 數級距</h2>
                        </div>
                        <span class="text-cb3 text-gray4 shrink-0">共 <span class="text-gray5 font-medium" data-opp-units-count>0</span> 項</span>
                    </div>

                    <div class="self-stretch flex flex-row items-center gap-2">
                        <label class="min-w-0 flex-1">
                            <span class="sr-only">新增 U 數級距</span>
                            <input
                                type="text"
                                class="form-input"
                                placeholder="輸入 U 數級距（例：50-300U）後新增"
                                maxlength="60"
                                data-opp-units-add-input
                            >
                        </label>
                        <button type="button" class="btn-primary shrink-0 whitespace-nowrap" data-opp-units-add>
                            <i data-lucide="plus" class="w-4 h-4"></i>
                            <span>新增級距</span>
                        </button>
                    </div>

                    <div class="list-empty" data-opp-units-empty hidden>尚無級距，請先新增。</div>
                    <div class="category-manager-list max-h-none" data-opp-units-list></div>
                    <p class="text-cb3 text-gray3">停用後商機表單 U 數下拉不會出現該級距，刪除則自清單移除。</p>
                </section>
                </div>

                <div class="self-stretch flex flex-wrap gap-2">
                    <a href="{{ site_href($page, '/opportunities/create') }}" class="btn-secondary" data-requires="opportunity.create">查看商機表單下拉</a>
                </div>
            </div>
        </div>
    </div>

@endsection
