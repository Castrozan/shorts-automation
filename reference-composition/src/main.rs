use fframes_skia_renderer::{SkiaFFramesRenderer, SkiaPipelineConfig, vulkan::SkiaVulkanCtx};
use fframes::{AudioMap, AudioTimestamp::{Eof, Second}, AudioTrack, Duration, EncoderOptions, FFramesContext, Frame, MediaDirectory, RenderOptions, Svgr, Video, cli};
use std::{fs, path::Path, process::ExitCode};
mod artwork;

struct Caption { start: f64, end: f64, words: String }
struct MetronomeFilm { frames: usize, cuts: Vec<f64>, captions: Vec<Caption>, phases: Vec<[f64; 3]> }

impl Video for MetronomeFilm {
    const WIDTH: usize = 1080;
    const HEIGHT: usize = 1920;
    const FPS: usize = 30;
    fn duration(&self) -> Duration<'_> { Duration::Frames(1800) }
    fn audio(&self) -> AudioMap<'_> { AudioMap::from([AudioTrack::new("soundtrack.wav", Second(0.0)..Eof)]) }
    fn render_frame<'a>(&'a self, frame: Frame, _: &FFramesContext<'a, '_>) -> Svgr<'a> {
        let index = frame.index as usize;
        if index >= self.frames { return r#"<svg xmlns="http://www.w3.org/2000/svg" width="1080" height="1920"/>"#.into(); }
        let time = index as f64 / Self::FPS as f64;
        let scene = self.cuts[1..].partition_point(|cut| *cut <= time);
        let end = self.cuts.get(scene + 1).copied().unwrap_or(self.frames as f64 / 30.0);
        let progress = (time - self.cuts[scene]) / (end - self.cuts[scene]);
        let caption = self.captions.iter().find(|caption| (caption.start..caption.end).contains(&time)).map(|caption| caption.words.as_str());
        artwork::draw(scene, progress, index, &self.phases, caption).into()
    }
}

fn main() -> Result<ExitCode, Box<dyn std::error::Error>> {
    let frames = fs::read_to_string("frames.txt")?.trim().parse::<usize>()?;
    let cuts = fs::read_to_string("cuts.txt")?.lines().map(str::parse).collect::<Result<Vec<f64>, _>>()?;
    let captions = fs::read_to_string("captions.tsv")?.lines().map(|line| {
        let mut fields = line.splitn(3, '\t');
        Ok::<_, Box<dyn std::error::Error>>(Caption { start: fields.next().ok_or("missing start")?.parse()?, end: fields.next().ok_or("missing end")?.parse()?, words: fields.next().ok_or("missing words")?.to_owned() })
    }).collect::<Result<Vec<_>, _>>()?;
    let phases = fs::read_to_string("phases.tsv")?.lines().map(|line| {
        let values = line.split_whitespace().map(str::parse).collect::<Result<Vec<f64>, _>>()?;
        Ok::<_, Box<dyn std::error::Error>>(values.try_into().map_err(|_| "three metronome phases required")?)
    }).collect::<Result<Vec<[f64;3]>, _>>()?;
    assert_eq!(cuts.len(), 9);
    assert_eq!(cuts[0], 0.0);
    assert!(cuts.windows(2).all(|pair| pair[0] < pair[1]));
    assert_eq!(phases.len(), frames);
    let directory = MediaDirectory::read_folder(Path::new("media"))?;
    let media = directory.process_media_source()?;
    let video = MetronomeFilm { frames, cuts, captions, phases };
    let options = RenderOptions { media: Some(&media), load_system_fonts: true, video_encoder_options: EncoderOptions { preferred_encoder: Some("mpeg4"), codec_params: None, qmin: 1, qmax: 3, ..Default::default() }, audio_encoder_options: EncoderOptions { sample_rate: 48000, ..Default::default() }, ..Default::default() };
    let graphics = SkiaVulkanCtx::new(MetronomeFilm::WIDTH, MetronomeFilm::HEIGHT)?;
    let renderer = SkiaFFramesRenderer::new_vulkan(&graphics, SkiaPipelineConfig::default())?;
    Ok(cli::new(&video, options).backend(renderer).default_output("master.mp4").run())
}
