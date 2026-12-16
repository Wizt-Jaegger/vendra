import { Navigate } from 'react-router-dom';

const PrivateRoute = ({ children, allowedRoles }) => {
    const userData = localStorage.getItem('user');
    const user = userData ? JSON.parse(userData) : null;

    if (!user) {
        return <Navigate to="/login" replace />;
    }

    
    if (!allowedRoles.includes(user.rol)) {
        return <Navigate to="/" replace />;
    }

    
    return children;
};

export default PrivateRoute;
