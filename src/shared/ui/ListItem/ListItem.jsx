import './ListItem.css'

export default function ListItem(
    {
        title,
        text,
        paddingTop,
        paddingBottom,
        direction,
        gap,
        imgWidth,
        imgHeight,
        marginLeftText,
        marginLeftItem,
        textAlign,
        icon = null,
        onClick
    }){


    const Img = {
        display: !icon ? 'none' : 'block',
        width: imgWidth ?? '25px',
        height: imgHeight ?? '25px',
    }

    const Text = {
        marginLeft: marginLeftText ?? '10px',
        textAlign: textAlign ?? 'left'
    }

    const Item = {
        marginLeft: marginLeftItem ?? '0px',
        display: 'flex',
        paddingTop: paddingTop ?? '0px',
        paddingBottom: paddingBottom ?? '0px',
        flexDirection: direction ?? 'column',
        gap: gap ?? '10px',
    }
    return (
        <div className='list-item' onClick={onClick}>
            <div style={Item}>
                <img src={icon} alt=""  className='list-item-img' style={Img}/>
                <div className='list-item-text' style={Text}>
                    <h3>{title}</h3>
                    <p>{text}</p>
                </div>
            </div>
        </div>
    )
}