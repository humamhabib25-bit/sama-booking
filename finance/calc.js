/* =====================================================================
   calc.js — الحسابات المالية (دوال نقية تُستخدم على الحاسبة والموبايل)
   ===================================================================== */
'use strict';

const FinCalc = (() => {
    const KINDS = {
        goods: 'بضاعة ومستلزمات',
        oper: 'تشغيل',
        debt: 'ديون وسلف',
        profit: 'أرباح مسحوبة',
    };
    const amt = x => Number(x.amount) || 0;
    const total = l => l.reduce((s, x) => s + amt(x), 0);

    /** تصنيف مبدئي حسب اسم البند، والمستخدم يكدر يغيره */
    function defaultKind(cat) {
        const c = String(cat || '');
        if (/أرباح|ارباح/.test(c)) return 'profit';
        if (/ديون|مدين|سلف|قرض|قسط/.test(c)) return 'debt';
        if (/مذخر|مذاخر|افلام|أفلام|مستلزمات/.test(c)) return 'goods';
        return 'oper';
    }
    const kindOf = (cat, kinds) => (kinds && KINDS[kinds[cat]] ? kinds[cat] : defaultKind(cat));

    /** أين ذهب الإيراد */
    function breakdown(revs, exps, kinds) {
        const o = { rev: total(revs), goods: 0, oper: 0, debt: 0, profit: 0, cats: {} };
        exps.forEach(e => {
            const k = kindOf(e.category, kinds);
            o[k] += amt(e);
            const c = e.category || 'بدون بند';
            o.cats[c] = (o.cats[c] || 0) + amt(e);
        });
        o.surplus = o.rev - o.goods - o.oper;
        o.left = o.surplus - o.debt - o.profit;
        o.days = new Set(revs.map(r => r.revenue_date)).size;
        o.margin = o.rev > 0 ? o.surplus / o.rev : 0;
        return o;
    }

    /** متوسط الإيراد لكل يوم من أيام الأسبوع (0 = الأحد) */
    function weekdays(revs) {
        const by = {};
        revs.forEach(r => { by[r.revenue_date] = (by[r.revenue_date] || 0) + amt(r); });
        const s = Array(7).fill(0), n = Array(7).fill(0);
        Object.entries(by).forEach(([d, v]) => {
            const [y, m, dd] = d.split('-').map(Number), i = new Date(y, m - 1, dd).getDay();
            s[i] += v; n[i]++;
        });
        return s.map((v, i) => ({ day: i, avg: n[i] ? v / n[i] : 0, count: n[i] }));
    }

    /** متوسط عدة أشهر */
    function average(list) {
        const n = list.length || 1, o = {};
        ['rev', 'goods', 'oper', 'debt', 'profit', 'surplus', 'left', 'days'].forEach(k => { o[k] = list.reduce((s, b) => s + b[k], 0) / n; });
        o.cats = {};
        list.forEach(b => Object.entries(b.cats).forEach(([c, v]) => { o.cats[c] = (o.cats[c] || 0) + v / n; }));
        o.margin = o.rev > 0 ? o.surplus / o.rev : 0;
        return o;
    }

    /** نقطة التعادل: كم لازم يدخل باليوم حتى تنغطي المصاريف التشغيلية بعد كلفة البضاعة */
    function breakEven(b, daysInMonth = 30) {
        const goodsRatio = b.rev > 0 ? b.goods / b.rev : 0;
        if (goodsRatio >= 1 || b.rev <= 0) return null;
        const month = b.oper / (1 - goodsRatio);
        return { month, day: month / daysInMonth, goodsRatio };
    }

    /**
     * توقع نهاية الشهر: المسجل فعلاً + (متوسط نفس اليوم من الأسبوع) لكل يوم باقي أو غير مسجل بعد آخر إدخال.
     * days: كل تواريخ الشهر المالي بالترتيب.
     */
    function forecast(days, revs, wk) {
        const by = {};
        revs.forEach(r => { by[r.revenue_date] = (by[r.revenue_date] || 0) + amt(r); });
        const recorded = Object.keys(by).sort();
        const last = recorded[recorded.length - 1] || '';
        const all = wk.filter(w => w.count), mean = all.length ? all.reduce((s, w) => s + w.avg, 0) / all.length : 0;
        let rest = 0, n = 0;
        days.forEach(d => {
            if (d <= last) return;
            const [y, m, dd] = d.split('-').map(Number), w = wk[new Date(y, m - 1, dd).getDay()];
            rest += w.count ? w.avg : mean; n++;
        });
        const actual = total(revs);
        return { actual, expected: actual + rest, daysLeft: n, last };
    }

    /** ماذا لو: نسب تغيير على شهر متوسط */
    function whatIf(b, { rev = 0, goods = 0, salaries = 0, other = 0 }, salaryCat = 'الرواتب') {
        const sal = b.cats[salaryCat] || 0;
        const r = b.rev * (1 + rev / 100);
        const goodsRatio = b.rev > 0 ? b.goods / b.rev : 0;
        const g = r * goodsRatio * (1 + goods / 100);         // البضاعة تكبر ويا الإيراد
        const s = sal * (1 + salaries / 100), o = (b.oper - sal) * (1 + other / 100);
        return { rev: r, goods: g, salaries: s, other: o, surplus: r - g - s - o };
    }

    return { KINDS, kindOf, defaultKind, breakdown, weekdays, average, breakEven, forecast, whatIf, total };
})();
if (typeof module !== 'undefined') module.exports = FinCalc;
