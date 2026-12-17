// Monthly depreciation of a fixed asset, in the smallest currency unit. The first month is the month of purchase.
const { addDays } = require('./hr');

const monthEnd = (month) => addDays(`${addDays(`${month}-01`, 32).slice(0, 7)}-01`, -1);
const nextMonth = (month) => addDays(`${month}-01`, 32).slice(0, 7);

// [{ month, date (last day), amount }] for months ending on or before `to`, stopping at the month of disposal.
const schedule = (asset, to) => {
    const rows = [];
    const total = asset.cost - asset.salvage;
    if (total <= 0) return rows;
    const months = asset.lifeYears * 12;
    let left = total;
    let book = asset.cost;
    for (let month = asset.purchaseDate.slice(0, 7), n = 1; n <= months + 600 && left > 0; month = nextMonth(month), n += 1) {
        const date = monthEnd(month);
        if (date > to || (asset.disposedOn && month > asset.disposedOn.slice(0, 7))) break;
        let amount = asset.method === 'wdv' ? Math.round((book * asset.wdvRate) / 1200) : n >= months ? left : Math.round(total / months);
        amount = Math.min(amount, left);
        if (amount > 0) rows.push({ month, date, amount });
        left -= amount;
        book -= amount;
    }
    return rows;
};

const accumulated = (asset, to) => schedule(asset, to).reduce((t, r) => t + r.amount, 0);

module.exports = { schedule, accumulated, monthEnd };
