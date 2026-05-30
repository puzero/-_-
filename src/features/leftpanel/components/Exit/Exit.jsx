import { useNavigate } from 'react-router-dom';
import { logoutRequest } from '../../../../api/auth';
import Button from '../../../../shared/ui/Button/Button'

export default function Exit(){

    const navigate = useNavigate();

    const handleLogout = async () => {
    try {
        await logoutRequest();
        navigate('/auth/login');
    } catch (error) {
        console.error('Logout failed:', error);
        localStorage.removeItem('access_token');
        navigate('/auth/login');
    }
    };

    return (
        <div className='exit'>
            <Button src={"/icons/exit.svg"} width={"100%"} onClick={handleLogout}/>
        </div>
    )
}