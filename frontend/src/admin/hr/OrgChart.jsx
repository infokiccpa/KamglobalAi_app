import { Link } from 'react-router-dom';
import { useAdminData } from '../useAdminData';
import { PageTitle, Spinner, ErrorNote, Empty } from '../AdminUi';
import { HR } from './shared';

const Branch = ({ person, under }) => (
    <li>
        <div className="hr-node">
            <Link to={`/admin/hr/employees/${person._id}`}>{person.name}</Link>
            <span>{[person.designation, person.department].filter(Boolean).join(' · ')}</span>
        </div>
        {under.get(person.login)?.length > 0 && (
            <ul>{under.get(person.login).map((p) => <Branch key={p._id} person={p} under={under} />)}</ul>
        )}
    </li>
);

// Builds the tree from each login's "Reports to". Anyone caught in a loop is listed at the top.
const build = (people) => {
    const logins = new Set(people.map((p) => p.login).filter(Boolean));
    const under = new Map();
    const roots = [];
    people.forEach((p) => {
        if (p.manager && p.manager !== p.login && logins.has(p.manager)) under.set(p.manager, [...(under.get(p.manager) || []), p]);
        else roots.push(p);
    });
    const seen = new Set();
    const visit = (p) => {
        seen.add(p._id);
        const kids = (under.get(p.login) || []).filter((k) => !seen.has(k._id));
        under.set(p.login, kids);
        kids.forEach(visit);
    };
    roots.forEach(visit);
    people.forEach((p) => {
        if (seen.has(p._id)) return;
        roots.push(p);
        visit(p);
    });
    return { roots, under };
};

const OrgChart = () => {
    const { data, error } = useAdminData(`${HR}/org`);
    const tree = data && build(data.data);

    return (
        <>
            <PageTitle title="Org chart" sub="Who reports to whom. A Super Admin sets “Reports to” under Users & access." />
            <ErrorNote>{error}</ErrorNote>
            {!tree ? !error && <Spinner /> : tree.roots.length === 0 ? <Empty title="No employees yet" /> : (
                <div className="adm-card hr-org">
                    <ul>{tree.roots.map((p) => <Branch key={p._id} person={p} under={tree.under} />)}</ul>
                </div>
            )}
        </>
    );
};

export default OrgChart;
