use std::{fmt::Write, f64::consts::PI};

const DEVICE_COLORS: [&str; 3] = ["#f2bc6a", "#60d4c3", "#f28c77"];
const CASE_GRADIENTS: [&str; 3] = ["url(#walnut)", "url(#jade)", "url(#rose)"];

fn smooth(value: f64) -> f64 { let value = value.clamp(0.0,1.0); value*value*(3.0-2.0*value) }
fn label(svg: &mut String, x: f64, y: f64, size: f64, color: &str, text: &str, weight: usize) {
    let text = text.replace('&', "&amp;").replace('<', "&lt;");
    write!(svg,r##"<text x="{x}" y="{y}" text-anchor="middle" font-family="DejaVu Sans" font-size="{size}" font-weight="{weight}" fill="{color}">{text}</text>"##).unwrap();
}
fn arrow(svg: &mut String, x: f64, y: f64, length: f64, color: &str) {
    let direction = length.signum();
    let end = x+length;
    write!(svg,r##"<path d="M{x} {y}H{end}m{} -23l{} 23l{} 23" stroke="{color}" stroke-width="13" fill="none" stroke-linecap="round" stroke-linejoin="round"/>"##,-27.0*direction,27.0*direction,-27.0*direction).unwrap();
}
fn background(svg: &mut String, warm: f64, time: f64) {
    svg.push_str(r##"<rect width="1080" height="1920" fill="url(#wall)"/><path d="M0 70L1080 0V980L0 1230Z" fill="#2b6467" opacity="0.25"/><path d="M0 0H1080V162L0 602Z" fill="#e9cd9c" opacity="0.055"/><path d="M-20 255L1080 12V66L0 338Z" fill="#e9cd9c" opacity="0.09"/><path d="M70 0V1150M1010 0V1150M70 186H1010M70 965H1010" stroke="#b2d4c7" stroke-width="5" opacity="0.13"/><ellipse cx="510" cy="660" rx="650" ry="680" fill="url(#wallGlow)"/><circle cx="1040" cy="130" r="350" fill="url(#sunGlow)" opacity="0.57"/>"##);
    write!(svg,r##"<ellipse cx="510" cy="1010" rx="810" ry="520" fill="url(#sunGlow)" opacity="{}"/>"##, warm*0.35).unwrap();
    for i in 0..21 {
        let x = (i*157+17)%1080;
        let y = (i*211+93)%1150;
        let opacity = 0.11+0.06*(time*0.75+i as f64).sin();
        write!(svg,r##"<circle cx="{x}" cy="{y}" r="{}" fill="#fce9b9" opacity="{opacity}"/>"##,2+i%3).unwrap();
    }
}
fn table(svg: &mut String, surface: f64) {
    write!(svg,r##"<path d="M0 {}L1080 {}V{surface}H0Z" fill="url(#tableTop)"/><rect x="0" y="{surface}" width="1080" height="{}" fill="url(#tableFront)"/><path d="M0 {surface}H1080" stroke="#f1c68d" stroke-width="7" opacity="0.71"/><path d="M0 {}H1080" stroke="#633e33" stroke-width="4" opacity="0.5"/>"##,surface-56.0,surface-90.0,1920.0-surface,surface+44.0).unwrap();
    for i in 0..12 {
        let y = surface+80.0+i as f64*64.0;
        write!(svg,r##"<path d="M-30 {y}Q310 {} 550 {}T1110 {}" fill="none" stroke="#e5a76d" stroke-width="2" opacity="0.17"/>"##,y-19.0,y+6.0,y-8.0).unwrap();
    }
}
fn metronome(svg: &mut String, x: f64, base: f64, scale: f64, phase: f64, index: usize, hot: f64) {
    let color=DEVICE_COLORS[index];
    let case=CASE_GRADIENTS[index];
    let angle=23.0*phase.sin();
    let impulse=(1.0-(phase.sin().abs()*10.0)).clamp(0.0,1.0);
    write!(svg,r##"<g transform="translate({x} {base}) scale({scale})"><ellipse cx="12" cy="7" rx="118" ry="23" fill="#171f23" opacity="0.33"/><path d="M-104 -18L-45 -363L-29 -382H55L121 -21L96 0H-106Z" fill="#102e33" stroke="#172a2c" stroke-width="5"/><path d="M-106 -15L-41 -379H45L106 -15Z" fill="{case}" stroke="#1d3334" stroke-width="5"/><path d="M45 -379L55 -366L121 -21L106 -15Z" fill="#10292d" opacity="0.8"/><path d="M-93 -22L-37 -365H38L94 -22Z" fill="none" stroke="{color}" stroke-width="3" opacity="0.65"/><path d="M-20 -328H20L58 -65H-58Z" fill="url(#dial)" stroke="#edd3a0" stroke-width="3"/><path d="M-12 -321L-42 -83M12 -321L42 -83" stroke="#173639" stroke-width="2" opacity="0.8"/><path d="M-66 -37H66" stroke="#e9bd84" stroke-width="3"/><rect x="-115" y="-17" width="230" height="20" rx="6" fill="#102d32" stroke="#bf925a" stroke-width="3"/><path d="M-89 9H-53M53 9H89" stroke="#142e30" stroke-width="10" stroke-linecap="round"/>"##).unwrap();
    for mark in 0..9 {
        let y = -310.0+mark as f64*25.0;
        let width=if mark%2==0 { 14.0 } else { 8.0 };
        write!(svg,r##"<path d="M{} {y}H{}M{} {y}H{}" stroke="#315355" stroke-width="2.5" stroke-linecap="round"/>"##,-20.0-mark as f64*2.2,-20.0-mark as f64*2.2+width,20.0+mark as f64*2.2-width,20.0+mark as f64*2.2).unwrap();
    }
    write!(svg,r##"<circle cx="0" cy="-57" r="27" fill="#102c33" stroke="#b9aa8f" stroke-width="3"/><g transform="translate(0 -57) rotate({angle})"><path d="M0 9V-326" stroke="#1a3032" stroke-width="13" stroke-linecap="round"/><path d="M-2 7V-325" stroke="url(#brass)" stroke-width="6" stroke-linecap="round"/><path d="M-22 -203L-13 -231H13L22 -203L17 -188H-17Z" fill="url(#brass)" stroke="#56442c" stroke-width="3"/><path d="M-11 -224H11" stroke="#fff2bd" stroke-width="3" opacity="0.8"/><circle cx="0" cy="-326" r="6.5" fill="#f7dfa5"/></g><circle cx="0" cy="-57" r="11" fill="url(#brass)"/><circle cx="0" cy="-57" r="{}" fill="none" stroke="{color}" stroke-width="4" opacity="{}"/>"##,29.0+impulse*15.0,(impulse*0.65+hot*0.09).clamp(0.0,0.85)).unwrap();
    svg.push_str("</g>");
}
fn can(svg: &mut String, x: f64, y: f64, radius: f64, rotation: f64) {
    write!(svg,r##"<g transform="translate({x} {y})"><circle cx="26" cy="-9" r="{radius}" fill="url(#canSide)" stroke="#28494f" stroke-width="3"/><path d="M0 -{radius}L26 {}A{radius} {radius} 0 0 1 26 {}L0 {radius}Z" fill="url(#canSide)"/><circle r="{radius}" fill="url(#silver)" stroke="#27464c" stroke-width="4"/><circle r="{}" fill="#829e9d" stroke="#eff0d2" stroke-width="3"/><circle r="{}" fill="#567a7c" stroke="#bed2c8" stroke-width="2"/><g transform="rotate({rotation})"><rect x="-8" y="-{}" width="16" height="{}" rx="6" fill="#f4e5b4"/><path d="M-9 0Q0 -13 9 0Q0 14 -9 0Z" fill="#24494e" stroke="#c4d6c7" stroke-width="3"/></g></g>"##,-radius-9.0,radius-9.0,radius*0.80,radius*0.65,radius*0.76,radius*0.34).unwrap();
}
fn displacement(phases: [f64;3]) -> f64 { -40.0*phases.iter().map(|phase| phase.sin()).sum::<f64>()/3.0 }
fn board(svg: &mut String, phases: [f64; 3], surface: f64, lift: f64, can_entrance: f64, mobile: f64, focus: Option<usize>, glow: f64) {
    let movement = displacement(phases)*mobile;
    let radius=62.0;
    let top=surface-45.0-2.0*radius*lift;
    let center=480.0+movement;
    write!(svg,r##"<ellipse cx="480" cy="{}" rx="475" ry="28" fill="#181f22" opacity="0.29"/>"##,surface+4.0).unwrap();
    if can_entrance>0.0 {
        let roller_shift=movement/2.0;
        let travel=(1.0-can_entrance)*340.0;
        can(svg,239.0+roller_shift-travel,surface-radius,radius,roller_shift/radius*180.0/PI);
        can(svg,721.0+roller_shift+travel,surface-radius,radius,roller_shift/radius*180.0/PI);
    }
    write!(svg,r##"<g transform="translate({center} {top})"><path d="M-425 -15L-397 -36H427L451 -15L413 2H-425Z" fill="url(#plyTop)" stroke="#5f4435" stroke-width="3"/><rect x="-425" y="-15" width="850" height="60" rx="4" fill="url(#ply)" stroke="#604333" stroke-width="4"/><path d="M-420 -5H420M-420 13H420M-420 31H420" stroke="#f6cd8b" stroke-width="3" opacity="0.52"/><path d="M-420 43H420" stroke="#372e2b" stroke-width="5"/></g>"##).unwrap();
    for index in 0..3 {
        let x=center+(index as f64-1.0)*274.0;
        if let Some(selected)=focus { if selected!=index { svg.push_str(r##"<g opacity="0.65">"##); } }
        metronome(svg,x,top-25.0,1.0,phases[index],index,glow);
        if let Some(selected)=focus { if selected!=index { svg.push_str("</g>"); } }
    }
}
fn camera(svg: &mut String, scale: f64, center_x: f64, center_y: f64, target_y: f64) {
    write!(svg,r##"<g transform="translate(480 {target_y}) scale({scale}) translate({} {})">"##,-center_x,-center_y).unwrap();
}
fn badge(svg:&mut String, text:&str, x:f64, y:f64, color:&str) {
    let width=(text.len() as f64*23.5+56.0).min(780.0);
    write!(svg,r##"<rect x="{}" y="{}" width="{width}" height="64" rx="32" fill="#102e35" stroke="{color}" stroke-width="2.5" opacity="0.96"/>"##,x-width/2.0,y-43.0).unwrap();
    label(svg,x,y,33.0,color,text,700);
}
fn timing_lines(svg: &mut String, index: usize, phases: &[[f64; 3]], center_y: f64, scale: f64, consolidated: bool) {
    let count=90usize;
    let earliest=index.saturating_sub(count-1);
    let left=135.0;
    let right=842.0;
    let width=right-left;
    let color="#d3e9dc";
    let visible_start=if index+1<count {count-index-1} else {0};
    for lane in 0..3 {
        let y=center_y+(lane as f64-1.0)*70.0*scale;
        let tint=DEVICE_COLORS[lane];
        write!(svg,r##"<path d="M{left} {y}H{right}" stroke="{color}" stroke-width="3" opacity="0.26"/><circle cx="{}" cy="{y}" r="10" fill="{tint}"/>"##,left-24.0).unwrap();
        for current in (earliest+1)..=index {
            if (phases[current-1][lane]/PI).floor() != (phases[current][lane]/PI).floor() {
                let x=left+(current-earliest+visible_start) as f64/(count-1) as f64*width;
                let opacity=0.28+0.72*((current-earliest+visible_start) as f64/count as f64);
                write!(svg,r##"<path d="M{x} {}V{}" stroke="{tint}" stroke-width="8" stroke-linecap="round" opacity="{opacity}"/>"##,y-24.0*scale,y+24.0*scale).unwrap();
            }
        }
    }
    if consolidated {
        write!(svg,r##"<path d="M{right} {}V{}" stroke="#fff3b5" stroke-width="4" stroke-dasharray="8 9" opacity="0.65"/>"##,center_y-105.0*scale,center_y+105.0*scale).unwrap();
    }
}
fn rhythm_comparison(svg: &mut String,index:usize,phases:&[[f64;3]],consolidated:bool) {
    let count=90usize;
    let earliest=index.saturating_sub(count-1);
    let visible_start=if index+1<count {count-index-1} else {0};
    let left=385.0;
    let right=903.0;
    for lane in 0..3 {
        let base=621.0+lane as f64*300.0;
        let tint=DEVICE_COLORS[lane];
        write!(svg,r##"<path d="M{left} {}H{right}" stroke="#cbe0d3" stroke-width="4" opacity="0.32"/><path d="M{left} {}H{right}" stroke="#cbe0d3" stroke-width="2" opacity="0.11"/>"##,base-122.0,base+12.0).unwrap();
        metronome(svg,220.0,base,0.64,phases[index][lane],lane,0.5);
        for current in (earliest+1)..=index {
            if (phases[current-1][lane]/PI).floor() != (phases[current][lane]/PI).floor() {
                let x=left+(current-earliest+visible_start) as f64/(count-1) as f64*(right-left);
                let opacity=0.40+0.60*((current-earliest+visible_start) as f64/count as f64);
                write!(svg,r##"<path d="M{x} {}V{}" stroke="{tint}" stroke-width="13" stroke-linecap="round" opacity="{opacity}"/>"##,base-183.0,base-61.0).unwrap();
                if consolidated && lane==2 {write!(svg,r##"<path d="M{x} {}V{}" stroke="#fff1ba" stroke-width="4" stroke-dasharray="8 12" opacity="0.42"/>"##,base-783.0,base-39.0).unwrap();}
            }
        }
    }
}
fn caption(svg: &mut String, text: &str) {
    let width=(text.chars().count() as f64*36.0+130.0).clamp(305.0,895.0);
    let size=if text.chars().count()>23 {53.0} else {57.0};
    write!(svg,r##"<rect x="{}" y="1440" width="{width}" height="105" rx="22" fill="#10282f" stroke="#83a99e" stroke-width="2" opacity="0.97"/>"##,480.0-width/2.0).unwrap();
    label(svg,480.0,1510.0,size,"#fff7df",text,700);
}

pub fn draw(scene: usize, progress:f64, index:usize, all_phases:&[[f64;3]], caption_text:Option<&str>) -> String {
    let time=index as f64/30.0;
    let phases=all_phases[index];
    let progress=smooth(progress);
    let mut svg=String::from(r##"<svg xmlns="http://www.w3.org/2000/svg" width="1080" height="1920" viewBox="0 0 1080 1920"><defs>
    <linearGradient id="wall" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#0b313e"/><stop offset="0.5" stop-color="#265d62"/><stop offset="1" stop-color="#193a43"/></linearGradient>
    <radialGradient id="wallGlow"><stop stop-color="#77a69d" stop-opacity="0.47"/><stop offset="1" stop-color="#457d80" stop-opacity="0"/></radialGradient>
    <radialGradient id="sunGlow"><stop stop-color="#ffe4a1" stop-opacity="0.75"/><stop offset="1" stop-color="#ffe4a1" stop-opacity="0"/></radialGradient>
    <linearGradient id="tableTop" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#d3a46d"/><stop offset="1" stop-color="#997052"/></linearGradient>
    <linearGradient id="tableFront" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#87583e"/><stop offset="0.38" stop-color="#674a3d"/><stop offset="1" stop-color="#293e40"/></linearGradient>
    <linearGradient id="plyTop"><stop stop-color="#f7d08b"/><stop offset="1" stop-color="#b78a58"/></linearGradient>
    <linearGradient id="ply" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#dba86c"/><stop offset="0.52" stop-color="#a67c51"/><stop offset="1" stop-color="#795339"/></linearGradient>
    <linearGradient id="walnut"><stop stop-color="#8e4935"/><stop offset="0.30" stop-color="#c17749"/><stop offset="1" stop-color="#6b3e31"/></linearGradient>
    <linearGradient id="jade"><stop stop-color="#1e6964"/><stop offset="0.30" stop-color="#409f8c"/><stop offset="1" stop-color="#1a5556"/></linearGradient>
    <linearGradient id="rose"><stop stop-color="#793f46"/><stop offset="0.30" stop-color="#bb6763"/><stop offset="1" stop-color="#623946"/></linearGradient>
    <linearGradient id="dial"><stop stop-color="#f6e4bc"/><stop offset="0.47" stop-color="#c9bb94"/><stop offset="1" stop-color="#938e80"/></linearGradient>
    <linearGradient id="brass"><stop stop-color="#785735"/><stop offset="0.30" stop-color="#ffdda1"/><stop offset="0.68" stop-color="#d4a661"/><stop offset="1" stop-color="#8c6843"/></linearGradient>
    <linearGradient id="silver"><stop stop-color="#c9ded6"/><stop offset="0.4" stop-color="#8daeb0"/><stop offset="1" stop-color="#4b6e73"/></linearGradient>
    <linearGradient id="canSide"><stop stop-color="#a4bcbb"/><stop offset="1" stop-color="#3e6568"/></linearGradient>
    </defs>"##);
    background(&mut svg,if scene>=6 {progress*0.35+0.5} else {0.12},time);
    match scene {
        0 => {
            camera(&mut svg,1.04+progress*0.04,480.0,855.0,814.0);
            table(&mut svg,1150.0);
            board(&mut svg,phases,1150.0,1.0,1.0,1.0,None,0.0);
            svg.push_str("</g>");
            badge(&mut svg,"LISTEN TO THE TICKS",480.0,335.0,"#f7d98f");
            timing_lines(&mut svg,index,all_phases,1300.0,0.72,false);
        }
        1 => {
            camera(&mut svg,1.05+progress*0.06,480.0,892.0,810.0);
            table(&mut svg,1150.0);
            board(&mut svg,phases,1150.0,0.0,0.0,0.0,None,0.0);
            svg.push_str("</g>");
            badge(&mut svg,"FIXED TABLE",480.0,365.0,"#d9f2df");
            
        }
        2 => {
            badge(&mut svg,"SEPARATE TICKS",480.0,260.0,"#f7d98f");
            rhythm_comparison(&mut svg,index,all_phases,false);
        }
        3 => {
            camera(&mut svg,1.03,480.0,915.0,825.0);
            table(&mut svg,1150.0);
            let lift=smooth(progress*3.5);
            let entrance=smooth((progress-0.15)*2.5);
            board(&mut svg,phases,1150.0,lift,entrance,smooth((progress-0.68)*3.15),None,0.0);
            svg.push_str("</g>");
            badge(&mut svg,"ROLLING CANS",480.0,400.0,"#f8d9a0");
            if entrance>0.8 {
                arrow(&mut svg,330.0,1240.0,-95.0,"#f8df9c");
                arrow(&mut svg,630.0,1240.0,95.0,"#f8df9c");
            }
        }
        4 => {
            camera(&mut svg,1.65+progress*0.13,300.0,866.0,820.0);
            table(&mut svg,1150.0);
            board(&mut svg,phases,1150.0,1.0,1.0,1.0,Some(0),0.2);
            let movement=displacement(phases);
            let swing=phases[0].sin();
            arrow(&mut svg,206.0,560.0,95.0*swing.signum(),"#ffe5a3");
            arrow(&mut svg,290.0,1100.0,90.0*movement.signum(),"#ffe5a3");
            svg.push_str("</g>");
            badge(&mut svg,"ARM MOVES THE BOARD",480.0,230.0,"#ffe1a3");
        }
        5 => {
            let movement=displacement(phases);
            svg.push_str(r##"<defs><clipPath id="detailWindow"><circle cx="480" cy="405" r="225"/></clipPath></defs><circle cx="480" cy="405" r="234" fill="#19454e" stroke="#eec785" stroke-width="5"/>"##);
            svg.push_str(r##"<g clip-path="url(#detailWindow)">"##);
            write!(svg,r##"<g transform="translate(480 405) scale(2.9) translate({} -890)">"##,-480.0).unwrap();
            board(&mut svg,phases,1150.0,1.0,1.0,1.0,None,0.6);
            svg.push_str("</g></g>");
            arrow(&mut svg,480.0,660.0,160.0*movement.signum(),"#f9dfa6");
            camera(&mut svg,1.03,480.0,890.0,1110.0);
            table(&mut svg,1150.0);
            board(&mut svg,phases,1150.0,1.0,1.0,1.0,None,0.3);
            for index in 0..3 {
                let x=480.0+movement+(index as f64-1.0)*274.0;
                write!(svg,r##"<path d="M{x} 1014V916m-12 15 12 -15 12 15" fill="none" stroke="{}" stroke-width="7" stroke-linecap="round" stroke-linejoin="round" opacity="0.92"/>"##,DEVICE_COLORS[index]).unwrap();
            }
            svg.push_str("</g>");
            badge(&mut svg,"BOARD MOVES THE ARMS",480.0,123.0,"#c6f5d9");
        }
        6 => {
            badge(&mut svg,"TICKS LINE UP",480.0,260.0,"#f7d98f");
            rhythm_comparison(&mut svg,index,all_phases,true);
        }
        7 => {
            camera(&mut svg,1.08+progress*0.015,480.0,825.0,760.0);
            table(&mut svg,1150.0);
            board(&mut svg,phases,1150.0,1.0,1.0,1.0,None,0.7);
            svg.push_str("</g>");
            timing_lines(&mut svg,index,all_phases,1300.0,0.68,true);
        }
        _ => {
            camera(&mut svg,1.04-progress*0.045,480.0,855.0,800.0);
            table(&mut svg,1150.0);
            board(&mut svg,phases,1150.0,1.0,1.0,1.0,None,1.0);
            svg.push_str("</g>");
            let pulse=(1.0-phases.iter().map(|phase| phase.sin().abs()).sum::<f64>()/3.0*7.0).clamp(0.0,1.0);
            let x=480.0;
            write!(svg,r##"<circle cx="{x}" cy="1280" r="{}" fill="none" stroke="#ffe0a0" stroke-width="6" opacity="{}"/><circle cx="{x}" cy="1280" r="{}" fill="#ffe0a0" opacity="{}"/>"##,70.0+55.0*(1.0-pulse),pulse*0.9,19.0+pulse*20.0,0.5+pulse*0.5).unwrap();
            badge(&mut svg,"IN STEP",480.0,388.0,"#ffebba");
        }
    }
    if scene==0 || scene==3 || scene==6 {
        label(&mut svg,480.0,1660.0,29.0,"#dbdbbf","Illustration · time compressed",400);
    }
    if let Some(text)=caption_text { caption(&mut svg,text); }
    svg.push_str("</svg>");
    svg
}
