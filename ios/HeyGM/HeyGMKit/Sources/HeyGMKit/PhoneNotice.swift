import Foundation

/// One card's arrival: a new card, or its author's answer to the person's reply.
public struct PhoneNotice: Equatable, Sendable {
    public let cardID: String
    public let title: String
    public let reply: Bool
}
