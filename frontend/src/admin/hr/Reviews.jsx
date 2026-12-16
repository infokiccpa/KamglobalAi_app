import { useState } from 'react';
import { useSend } from '../useSend';
import { useAdminData } from '../useAdminData';
import { can } from '../session';
import { PageTitle, Spinner, ErrorNote, Empty, Field, Badge } from '../AdminUi';
import RowList from '../fin/RowList';
import { HR } from './shared';

const STATE = { open: 'Waiting for own ratings', self_done: 'Waiting for manager', closed: 'Closed' };

const Review = ({ review, canRate, send }) => {
    const mineToDo = review.own && review.status !== 'closed';
    const managerToDo = !review.own && canRate && review.status !== 'closed';
    const field = review.own ? 'selfRating' : 'rating';
    const [ratings, setRatings] = useState(() => review.goals.map((g) => g[field] || ''));
    const [comment, setComment] = useState(() => (review.own ? review.selfComment : review.managerComment) || '');
    const submit = (e) => {
        e.preventDefault();
        send(`${HR}/reviews/${review._id}`, { method: 'PATCH', body: { ratings: ratings.map(Number), comment } });
    };

    return (
        <form className="adm-card adm-form" onSubmit={submit}>
            <h2>{review.employee?.name} · {review.cycle} <Badge value={review.status === 'closed' ? 'closed' : 'draft'} label={STATE[review.status]} /></h2>
            <div className="adm-table-wrap">
                <table className="adm-table">
                    <thead><tr><th scope="col">Goal</th><th scope="col">Weight</th><th scope="col">Own (1-5)</th><th scope="col">Manager (1-5)</th></tr></thead>
                    <tbody>
                        {review.goals.map((g, i) => {
                            const box = <input type="number" min="0" max="5" step="0.5" aria-label={`Rating for ${g.text}`} value={ratings[i]} onChange={(e) => setRatings((r) => r.map((v, n) => (n === i ? e.target.value : v)))} />;
                            return (
                                <tr key={g.text}>
                                    <td>{g.text}</td><td>{g.weight}%</td>
                                    <td>{mineToDo ? box : g.selfRating || '–'}</td>
                                    <td>{managerToDo ? box : g.rating || '–'}</td>
                                </tr>
                            );
                        })}
                    </tbody>
                </table>
            </div>
            {review.selfComment && !mineToDo && <p><b>Own comment:</b> {review.selfComment}</p>}
            {review.managerComment && !managerToDo && <p><b>Manager:</b> {review.managerComment}</p>}
            {(mineToDo || managerToDo) && (
                <>
                    <Field label="Comment" full><textarea rows={2} maxLength={2000} value={comment} onChange={(e) => setComment(e.target.value)} /></Field>
                    <div className="adm-form-actions"><button type="submit" className="adm-btn adm-btn--primary">{review.own ? 'Send my ratings' : 'Rate and close'}</button></div>
                </>
            )}
        </form>
    );
};

const NewReview = ({ send }) => {
    const people = useAdminData(`${HR}/org`).data?.data || [];
    const [form, setForm] = useState({ employee: '', cycle: '', goals: [{}] });
    const submit = async (e) => {
        e.preventDefault();
        if (await send(`${HR}/reviews`, { body: form })) setForm({ employee: '', cycle: '', goals: [{}] });
    };
    return (
        <form className="adm-card adm-form" onSubmit={submit}>
            <h2>Start a review</h2>
            <div className="adm-grid">
                <Field label="Employee *"><select required value={form.employee} onChange={(e) => setForm((f) => ({ ...f, employee: e.target.value }))}><option value="">Choose…</option>{people.map((p) => <option key={p._id} value={p._id}>{p.name}</option>)}</select></Field>
                <Field label="Period *"><input required maxLength={60} placeholder="2026 H1" value={form.cycle} onChange={(e) => setForm((f) => ({ ...f, cycle: e.target.value }))} /></Field>
            </div>
            <RowList title="Goals" columns={[['text', 'Goal', { maxLength: 500 }], ['weight', 'Weight %', { type: 'number', min: 0, max: 100 }]]} rows={form.goals} onChange={(goals) => setForm((f) => ({ ...f, goals }))} addLabel="Add goal" />
            <div className="adm-form-actions"><button type="submit" className="adm-btn adm-btn--primary">Start review</button></div>
        </form>
    );
};

const Reviews = ({ user }) => {
    const { res, error, send } = useSend(`${HR}/reviews`);
    const canRate = can(user, 'hrm', 'approve');
    return (
        <>
            <PageTitle title="Performance reviews" sub="The employee rates first, then the manager." />
            {canRate && <NewReview send={send} />}
            <ErrorNote>{error}</ErrorNote>
            {!res ? <Spinner /> : res.data.length === 0 ? <Empty title="No reviews yet" /> : res.data.map((r) => <Review key={`${r._id}-${r.status}`} review={r} canRate={canRate} send={send} />)}
        </>
    );
};

export default Reviews;
