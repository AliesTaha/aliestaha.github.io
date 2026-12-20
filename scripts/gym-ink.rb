# Compile the gym's ink into WebP alpha. iOS can skip the SVG filter on
# an HTML image and expose the original white rectangle.
require "open3"
require "fileutils"

def render_ink(file, output, *resize)
  pam, status = Open3.capture2("dwebp", "-quiet", file, *resize, "-pam", "-o", "-", binmode: true)
  header = pam.index("ENDHDR\n")
  abort "Expected RGBA from dwebp for #{file}" unless status.success? && header && pam.include?("DEPTH 4\n")

  # Precompute the original gym-ink sRGB matrix. Drop near-white WebP
  # noise so the margins around each figure are completely transparent.
  (header + "ENDHDR\n".size).step(pam.bytesize - 1, 4) do |i|
    r, g, b = pam.getbyte(i), pam.getbyte(i + 1), pam.getbyte(i + 2)
    coverage = (29 * (255 - r) + 68 * (255 - g) + 13 * (255 - b) + 50) / 100
    pam.setbyte(i, 46)
    pam.setbyte(i + 1, 33)
    pam.setbyte(i + 2, 23)
    pam.setbyte(i + 3, coverage < 5 ? 0 : coverage.clamp(0, 255))
  end

  # Keep a single RGB ink even in clear pixels. Only alpha carries detail.
  _, status = Open3.capture2("cwebp", "-quiet", "-exact", "-m", "6", "-alpha_q", "71",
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
