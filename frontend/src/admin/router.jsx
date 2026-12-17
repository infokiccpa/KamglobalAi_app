/* eslint-disable react-refresh/only-export-components */
// The router pieces the admin pages use. Pages are written with /admin/... addresses; these wrappers show the
// signed-in role's address instead (/sales/dashboard) and send a signed-out visitor to /login.
import { forwardRef, useCallback } from 'react';
import { Link as RouterLink, NavLink as RouterNavLink, Navigate as RouterNavigate, useNavigate as useRouterNavigate } from 'react-router-dom';
import { useSession } from './session';
import { roleSlug, toExternal } from '../lib/adminPaths';

export * from 'react-router-dom';

const useSlug = () => {
    const session = useSession();
    return session?.token ? roleSlug(session.user?.role) : null;
};

export const Link = forwardRef(function Link({ to, ...rest }, ref) {
    return <RouterLink ref={ref} to={toExternal(to, useSlug())} {...rest} />;
});

export const NavLink = forwardRef(function NavLink({ to, ...rest }, ref) {
    return <RouterNavLink ref={ref} to={toExternal(to, useSlug())} {...rest} />;
});

export const Navigate = ({ to, ...rest }) => <RouterNavigate to={toExternal(to, useSlug())} {...rest} />;

export const useNavigate = () => {
    const navigate = useRouterNavigate();
    const slug = useSlug();
    return useCallback((to, options) => navigate(typeof to === 'number' ? to : toExternal(to, slug), options), [navigate, slug]);
};
