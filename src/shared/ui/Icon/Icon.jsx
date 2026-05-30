import './Icon.css'

export default function Icon({src, width, height, onClick, children }){

    const Style = {
        width: width,
        height: height,
    }


    return (
        <div className="icon" onClick={onClick} style={Style}>
            <img 
                src={src}
            />
                {children }
        </div>
    )
}