import './Button.css'

export default function Button({text, src, color,width,height,borderRadius, onClick}){
    const Btn = {
        color: color ?? 'black',
        width: width ?? 'auto',
        height: height ?? 'auto',
        borderRadius: borderRadius ?? '0px'
    }
    return (
        <button className="Btn" style={Btn} onClick={onClick}>
            <img src={src} style={{display: !src ? 'none' : 'block'}} className="Btn-img"/>
            <span>{text}</span>
        </button>
    )
}