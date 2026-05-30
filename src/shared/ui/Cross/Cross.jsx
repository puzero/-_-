import './Cross.css'

export default function Cross({ onClick, children }){
    return(
        <div className="cross" onClick={onClick}>
            {children}
            X
        </div>
    )
}