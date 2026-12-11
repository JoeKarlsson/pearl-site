// Lifts the foreground out of every PNG in a folder with Apple's Vision, keeping the full frame so the
// frames stay in register. The visiting hand's frames (preview/public/kit/hand) are made this way.
// usage: swiftc -O scripts/hand-lift.swift -o /tmp/hand-lift && /tmp/hand-lift <in-dir> <out-dir>
import Foundation
import Vision
import CoreImage

let inDir = URL(fileURLWithPath: CommandLine.arguments[1])
let outDir = URL(fileURLWithPath: CommandLine.arguments[2])
let context = CIContext()
let files = try FileManager.default.contentsOfDirectory(atPath: inDir.path).filter { $0.hasSuffix(".png") }.sorted()
for name in files {
  let image = CIImage(contentsOf: inDir.appendingPathComponent(name))!
  let request = VNGenerateForegroundInstanceMaskRequest()
  let handler = VNImageRequestHandler(ciImage: image)
  try handler.perform([request])
  let out = outDir.appendingPathComponent(name)
  guard let result = request.results?.first else {
    // no subject: an empty frame, written fully transparent
    try context.writePNGRepresentation(of: CIImage(color: .clear).cropped(to: image.extent), to: out, format: .RGBA8, colorSpace: CGColorSpace(name: CGColorSpace.sRGB)!)
    print(name, "empty"); continue
  }
  let buffer = try result.generateMaskedImage(ofInstances: result.allInstances, from: handler, croppedToInstancesExtent: false)
  try context.writePNGRepresentation(of: CIImage(cvPixelBuffer: buffer), to: out, format: .RGBA8, colorSpace: CGColorSpace(name: CGColorSpace.sRGB)!)
  print(name, result.allInstances.count, "instances")
}
