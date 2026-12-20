# Compile the gym's ink into WebP alpha. iOS can skip the SVG filter on
# an HTML image and expose the original white rectangle.
require "open3"
require "fileutils"

def render_ink(file, output, *resize)
  pam, status = Open3.capture2("dwebp", "-quiet", file, *resize, "-pam", "-o", "-", binmode: true)
  header = pam.index("ENDHDR\n")
  abort "Expected RGBA from dwebp for #{file}" unless status.success? && header && pam.include?("DEPTH 4\n")

  # Store the drawing in RGB as well as alpha. Image processors on phones
  # can turn a single dark ink with variable alpha into a solid silhouette.
  # Use the same paper (#f3eee4) and ink (#2e2117) as the page.
  (header + "ENDHDR\n".size).step(pam.bytesize - 1, 4) do |i|
    r, g, b = pam.getbyte(i), pam.getbyte(i + 1), pam.getbyte(i + 2)
    coverage = (29 * (255 - r) + 68 * (255 - g) + 13 * (255 - b) + 50) / 100
    coverage = coverage < 5 ? 0 : coverage.clamp(0, 255)
    pam.setbyte(i, 243 - (197 * coverage + 127) / 255)
    pam.setbyte(i + 1, 238 - (205 * coverage + 127) / 255)
    pam.setbyte(i + 2, 228 - (205 * coverage + 127) / 255)
    pam.setbyte(i + 3, (coverage * 20).clamp(0, 255))
  end

  _, status = Open3.capture2("cwebp", "-quiet", "-exact", "-q", "89", "-m", "6",
                            "-o", output, "--", "-", stdin_data: pam, binmode: true)
  abort "Unable to encode #{output}" unless status.success?
end

Dir.chdir(File.expand_path("../assets/images", __dir__)) do
  FileUtils.mkdir_p(["ink", "mobile/ink"])
  files = Dir.glob("strength-*.webp").map { |name| [name, 480] }
  files.concat([["gym-bay.webp", 1008], ["bay-bridge.webp", 1024]])
  files.each do |file, width|
    render_ink(file, "ink/#{file}")
    render_ink(file, "mobile/ink/#{file}", "-resize", width.to_s, "0")
  end
end
